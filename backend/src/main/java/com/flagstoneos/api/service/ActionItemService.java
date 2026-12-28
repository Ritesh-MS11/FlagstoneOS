package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.MeetingLockedException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ActionItemService {

    private static final List<String> OPEN_STATUSES = List.of("OPEN", "IN_PROGRESS", "PENDING_VERIFICATION");

    private final ActionItemRepository actionItemRepository;
    private final MeetingRepository meetingRepository;
    private final MeetingService meetingService;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final GovernanceAuditRepository auditRepository;

    public ActionItemService(
            ActionItemRepository actionItemRepository,
            MeetingRepository meetingRepository,
            MeetingService meetingService,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.actionItemRepository = actionItemRepository;
        this.meetingRepository = meetingRepository;
        this.meetingService = meetingService;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional(readOnly = true)
    public List<ActionItemDetailDto> getMeetingActionDetails(Long meetingId) {
        meetingService.loadAndSyncMeeting(meetingId);
        List<ActionItem> items = actionItemRepository.findByCurrentMeetingIdOrderByIdAsc(meetingId);
        return toDetailDtos(items);
    }

    @Transactional(readOnly = true)
    public List<ActionItemDetailDto> getCarryableOpenActions(Long excludeMeetingId) {
        List<ActionItem> items = actionItemRepository
                .findByStatusInAndCurrentMeetingIdNotOrderByDueDateAsc(OPEN_STATUSES, excludeMeetingId);
        return toDetailDtos(items);
    }

    @Transactional
    public ActionItem createActionItem(Long meetingId, CreateActionItemRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 1);
        Meeting meeting = meetingService.loadAndSyncMeeting(meetingId);
        if (!"DRAFT".equals(meeting.getStatus())) {
            throw new MeetingLockedException("Cannot add action items to meeting with status " + meeting.getStatus());
        }

        ActionItem saved = persistActionItem(meeting, req, actor);
        recordAudit(actor, "ACTION_ITEM", saved.getId(), "ACTION_CREATED",
                "Created " + saved.getPersistentCode() + " [" + saved.getDiscipline() + "]");
        return saved;
    }

    @Transactional
    public ActionItemDetailDto createActionItemDetail(Long meetingId, CreateActionItemRequest req, Long actorUserId) {
        ActionItem saved = createActionItem(meetingId, req, actorUserId);
        return toDetailDtos(List.of(saved)).get(0);
    }

    @Transactional
    public List<ActionItemDetailDto> bulkImportActionItems(
            Long meetingId,
            BulkImportActionsRequest req,
            Long actorUserId
    ) {
        User actor = loadActor(actorUserId, 2);
        Meeting meeting = meetingService.loadAndSyncMeeting(meetingId);
        if (!"DRAFT".equals(meeting.getStatus())) {
            throw new MeetingLockedException("Cannot bulk-import actions into meeting with status " + meeting.getStatus());
        }

        List<ActionItem> created = new ArrayList<>();
        for (CreateActionItemRequest row : req.rows()) {
            created.add(persistActionItem(meeting, row, actor));
        }

        recordAudit(actor, "MEETING", meeting.getId(), "ACTIONS_BULK_IMPORTED",
                "Bulk imported " + created.size() + " action item(s) into " + meeting.getMeetingCode());
        return toDetailDtos(created);
    }

    @Transactional
    public ActionItemDetailDto updateActionItem(Long actionId, UpdateActionItemRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 2);
        ActionItem item = actionItemRepository.findById(actionId)
                .orElseThrow(() -> new ResourceNotFoundException("Action item not found: " + actionId));

        Meeting currentMeeting = meetingService.loadAndSyncMeeting(item.getCurrentMeetingId());
        if (!"DRAFT".equals(currentMeeting.getStatus())) {
            throw new MeetingLockedException("Cannot edit action item while meeting " + currentMeeting.getMeetingCode() + " is " + currentMeeting.getStatus());
        }
        if ("CLOSED".equals(item.getStatus()) || "VOID".equals(item.getStatus())) {
            throw new IllegalStateException("Cannot edit finalized action item " + item.getPersistentCode());
        }

        if (req.agendaRef() != null && !req.agendaRef().isBlank()) item.setAgendaRef(req.agendaRef().trim());
        if (req.discipline() != null && !req.discipline().isBlank()) item.setDiscipline(req.discipline().trim().toUpperCase(Locale.ROOT));
        if (req.zoneId() != null) {
            Zone zone = zoneRepository.findById(req.zoneId())
                    .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + req.zoneId()));
            item.setZoneId(zone.getId());
        }
        if (req.locationRef() != null) item.setLocationRef(req.locationRef().trim());
        if (req.title() != null && !req.title().isBlank()) item.setTitle(req.title().trim());
        if (req.description() != null) item.setDescription(req.description().trim());
        if (req.responsibleOrg() != null && !req.responsibleOrg().isBlank()) item.setResponsibleOrg(req.responsibleOrg().trim());
        if (req.actionOwnerName() != null) item.setActionOwnerName(req.actionOwnerName().trim());
        if (req.dueDate() != null) item.setDueDate(req.dueDate());
        if (req.priority() != null && !req.priority().isBlank()) item.setPriority(normalizePriority(req.priority()));
        if (req.status() != null && List.of("OPEN", "IN_PROGRESS", "PENDING_VERIFICATION").contains(req.status().trim().toUpperCase(Locale.ROOT))) {
            item.setStatus(req.status().trim().toUpperCase(Locale.ROOT));
        }
        if (req.proofNotes() != null) item.setProofNotes(req.proofNotes().trim());

        item.setUpdatedAt(OffsetDateTime.now());
        ActionItem saved = actionItemRepository.save(item);

        recordAudit(actor, "ACTION_ITEM", saved.getId(), "ACTION_UPDATED", "Updated " + saved.getPersistentCode());
        return toDetailDtos(List.of(saved)).get(0);
    }

    @Transactional
    public ActionItemDetailDto closeActionItem(Long actionId, CloseActionRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        ActionItem item = actionItemRepository.findById(actionId)
                .orElseThrow(() -> new ResourceNotFoundException("Action item not found: " + actionId));

        if ("CLOSED".equals(item.getStatus()) || "VOID".equals(item.getStatus())) {
            throw new IllegalStateException("Action item " + item.getPersistentCode() + " is already " + item.getStatus());
        }

        OffsetDateTime now = OffsetDateTime.now();
        item.setStatus("CLOSED");
        item.setVerifiedBy(actor.getId());
        if (req != null && req.proofNotes() != null) {
            item.setProofNotes(req.proofNotes());
        }
        item.setUpdatedAt(now);
        ActionItem saved = actionItemRepository.save(item);

        recordAudit(actor, "ACTION_ITEM", saved.getId(), "ACTION_CLOSED",
                req != null ? req.proofNotes() : "Closed");
        return toDetailDtos(List.of(saved)).get(0);
    }

    @Transactional
    public ActionItemDetailDto voidActionItem(Long actionId, VoidActionRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 4);
        ActionItem item = actionItemRepository.findById(actionId)
                .orElseThrow(() -> new ResourceNotFoundException("Action item not found: " + actionId));

        if ("VOID".equals(item.getStatus())) {
            throw new IllegalStateException("Action item " + item.getPersistentCode() + " is already VOID");
        }

        OffsetDateTime now = OffsetDateTime.now();
        item.setStatus("VOID");
        item.setUpdatedAt(now);
        ActionItem saved = actionItemRepository.save(item);

        recordAudit(actor, "ACTION_ITEM", saved.getId(), "ACTION_VOIDED", req.justification());
        return toDetailDtos(List.of(saved)).get(0);
    }

    public List<ActionItemDetailDto> toDetailDtos(List<ActionItem> items) {
        if (items.isEmpty()) return List.of();

        Map<Long, Zone> zoneMap = zoneRepository.findAll().stream()
                .collect(Collectors.toMap(Zone::getId, z -> z));
        Map<Long, User> userMap = userRepository.findAll().stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        Map<Long, Meeting> meetingMap = meetingRepository.findAll().stream()
                .collect(Collectors.toMap(Meeting::getId, m -> m));

        LocalDate today = LocalDate.now();
        return items.stream().map(a -> {
            Zone z = a.getZoneId() != null ? zoneMap.get(a.getZoneId()) : null;
            User u = a.getOwnerUserId() != null ? userMap.get(a.getOwnerUserId()) : null;
            Meeting origin = meetingMap.get(a.getOriginMeetingId());

            boolean active = !"CLOSED".equals(a.getStatus()) && !"VOID".equals(a.getStatus());
            boolean overdue = active && a.getDueDate() != null && today.isAfter(a.getDueDate());
            boolean chronic = active && (a.getCarryCount() >= 3 || (a.getCarryCount() >= 2 && overdue));

            String ownerDisplay = (a.getActionOwnerName() != null && !a.getActionOwnerName().isBlank())
                    ? a.getActionOwnerName()
                    : (u != null ? u.getFullName() : "Unassigned");

            String locRef = (a.getLocationRef() != null && !a.getLocationRef().isBlank())
                    ? a.getLocationRef()
                    : (z != null ? z.getLevelName() + " / " + z.getRoomNo() : "General");

            return new ActionItemDetailDto(
                    a.getId(),
                    a.getPersistentCode(),
                    a.getOriginMeetingId(),
                    origin != null ? origin.getMeetingCode() : "M-" + a.getOriginMeetingId(),
                    a.getCurrentMeetingId(),
                    a.getZoneId(),
                    z != null ? z.getZoneCode() : null,
                    z != null ? z.getZoneName() : null,
                    a.getAgendaRef(),
                    a.getDiscipline(),
                    locRef,
                    a.getTitle(),
                    a.getDescription(),
                    a.getResponsibleOrg(),
                    a.getOwnerUserId(),
                    ownerDisplay,
                    a.getRaisedDate(),
                    a.getDueDate(),
                    a.getPriority(),
                    a.getCarryCount(),
                    overdue,
                    chronic,
                    a.getStatus(),
                    a.getProofNotes(),
                    a.getVerifiedBy(),
                    a.getCreatedAt(),
                    a.getUpdatedAt()
            );
        }).toList();
    }

    private ActionItem persistActionItem(Meeting meeting, CreateActionItemRequest req, User actor) {
        Zone zone = null;
        if (req.zoneId() != null) {
            zone = zoneRepository.findById(req.zoneId())
                    .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + req.zoneId()));
        }

        OffsetDateTime now = OffsetDateTime.now();
        ActionItem item = new ActionItem();
        item.setPersistentCode(generatePersistentCode(zone));
        item.setOriginMeetingId(meeting.getId());
        item.setCurrentMeetingId(meeting.getId());
        item.setZoneId(req.zoneId());
        item.setAgendaRef(req.agendaRef() != null && !req.agendaRef().isBlank() ? req.agendaRef().trim() : "1.1");
        item.setDiscipline(req.discipline() != null && !req.discipline().isBlank()
                ? req.discipline().trim().toUpperCase(Locale.ROOT) : "GENERAL");
        item.setLocationRef(req.locationRef() != null && !req.locationRef().isBlank()
                ? req.locationRef().trim()
                : (zone != null ? zone.getLevelName() + " / " + zone.getRoomNo() : "General"));
        item.setTitle(req.title().trim());
        item.setDescription(req.description());
        item.setResponsibleOrg(req.responsibleOrg() != null && !req.responsibleOrg().isBlank()
                ? req.responsibleOrg().trim() : actor.getOrganization());
        item.setOwnerUserId(req.ownerUserId() != null ? req.ownerUserId() : actor.getId());
        item.setActionOwnerName(req.actionOwnerName() != null && !req.actionOwnerName().isBlank()
                ? req.actionOwnerName().trim() : actor.getFullName());
        item.setRaisedDate(req.raisedDate() != null ? req.raisedDate() : meeting.getMeetingDate());
        item.setDueDate(req.dueDate());
        item.setPriority(normalizePriority(req.priority()));
        item.setCarryCount(0);
        item.setIsGateBlocker(false);
        item.setStatus("OPEN");
        item.setCreatedAt(now);
        item.setUpdatedAt(now);

        return actionItemRepository.save(item);
    }

    private String normalizePriority(String priority) {
        if (priority == null || priority.isBlank()) return "MEDIUM";
        String upper = priority.trim().toUpperCase(Locale.ROOT);
        return List.of("LOW", "MEDIUM", "HIGH", "CRITICAL").contains(upper) ? upper : "MEDIUM";
    }

    private String generatePersistentCode(Zone zone) {
        String segment = "GEN";
        if (zone != null && zone.getZoneCode() != null && !zone.getZoneCode().isBlank()) {
            segment = zone.getZoneCode().split("-")[0];
        }
        String prefix = "ACT-" + segment + "-";
        long seq = actionItemRepository.countByPersistentCodeStartingWith(prefix) + 1;
        String candidate = String.format("%s%03d", prefix, seq);
        while (actionItemRepository.existsByPersistentCode(candidate)) {
            seq++;
            candidate = String.format("%s%03d", prefix, seq);
        }
        return candidate;
    }

    private User loadActor(Long actorUserId, int minTier) {
        User actor = userRepository.findById(actorUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + actorUserId));
        if (!Boolean.TRUE.equals(actor.getActive())) {
            throw new InsufficientAuthorityException("User account is inactive: " + actor.getFullName());
        }
        if (actor.getAuthorityTier() < minTier) {
            throw new InsufficientAuthorityException(
                    "Authority Tier " + minTier + "+ required; user " + actor.getFullName() + " is Tier " + actor.getAuthorityTier()
            );
        }
        return actor;
    }

    private void recordAudit(User actor, String entityType, Long entityId, String actionType, String justification) {
        GovernanceAudit audit = new GovernanceAudit();
        audit.setActorUserId(actor.getId());
        audit.setActorTier(actor.getAuthorityTier());
        audit.setActorEmail(actor.getEmail());
        audit.setActorName(actor.getFullName());
        audit.setActorRole(com.flagstoneos.api.auth.Role.fromTier(actor.getAuthorityTier()).name());
        audit.setEngineName("ENGINE_2");
        audit.setEntityType(entityType);
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
