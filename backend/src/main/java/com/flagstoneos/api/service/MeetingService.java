package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.CreateMeetingRequest;
import com.flagstoneos.api.dto.ImportActionsRequest;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.MeetingLockedException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;

@Service
public class MeetingService {

    private static final List<String> OPEN_STATUSES = List.of("OPEN", "IN_PROGRESS", "PENDING_VERIFICATION");

    private final MeetingRepository meetingRepository;
    private final ActionItemRepository actionItemRepository;
    private final UserRepository userRepository;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;

    public MeetingService(
            MeetingRepository meetingRepository,
            ActionItemRepository actionItemRepository,
            UserRepository userRepository,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.meetingRepository = meetingRepository;
        this.actionItemRepository = actionItemRepository;
        this.userRepository = userRepository;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional
    public Meeting createMeeting(CreateMeetingRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        Optional<Meeting> previousMeeting = meetingRepository.findTopByOrderByIdDesc();

        Meeting meeting = new Meeting();
        meeting.setMeetingCode(req.meetingCode());
        meeting.setTitle(req.title());
        meeting.setMeetingDate(req.meetingDate());
        meeting.setStatus("DRAFT");
        java.time.LocalTime start = req.startTime() != null ? req.startTime() : java.time.LocalTime.of(9, 0);
        java.time.LocalTime end = req.endTime() != null ? req.endTime() : start.plusHours(1);
        if (!end.isAfter(start)) {
            throw new IllegalStateException("Meeting endTime must be after startTime");
        }

        String rawType = req.meetingType() != null && !req.meetingType().isBlank()
                ? req.meetingType().trim().toUpperCase()
                : "WEEKLY";
        List<String> allowedTypes = List.of("DAILY", "WEEKLY", "MONTHLY", "QUARTERLY", "ADHOC", "CANCELLED");
        meeting.setMeetingType(allowedTypes.contains(rawType) ? rawType : "WEEKLY");
        if (req.scopeName() != null && !req.scopeName().isBlank()) {
            meeting.setScopeName(req.scopeName().trim());
        }
        meeting.setStartTime(start);
        meeting.setEndTime(end);
        meeting.setCreatedBy(actor.getId());
        meeting.setCreatedAt(OffsetDateTime.now());
        Meeting saved = meetingRepository.save(meeting);

        if (req.scopeName() == null && isToggleEnabled("E2_AUTO_CARRY_FORWARD") && previousMeeting.isPresent()) {
            List<ActionItem> openItems = actionItemRepository.findByCurrentMeetingIdAndStatusIn(
                    previousMeeting.get().getId(), OPEN_STATUSES
            );
            OffsetDateTime now = OffsetDateTime.now();
            for (ActionItem item : openItems) {
                item.setCurrentMeetingId(saved.getId());
                item.setCarryCount(item.getCarryCount() + 1);
                item.setUpdatedAt(now);
            }
            actionItemRepository.saveAll(openItems);
        }

        recordAudit(actor, "MEETING", saved.getId(), "MEETING_CREATED", "Created meeting " + saved.getMeetingCode());
        return saved;
    }

    @Transactional
    public List<ActionItem> importActions(Long meetingId, ImportActionsRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        Meeting meeting = loadAndSyncMeeting(meetingId);
        if (!"DRAFT".equals(meeting.getStatus())) {
            throw new MeetingLockedException("Cannot import actions into meeting with status " + meeting.getStatus());
        }

        OffsetDateTime now = OffsetDateTime.now();
        List<ActionItem> imported = new java.util.ArrayList<>();
        for (Long actionId : req.actionItemIds()) {
            ActionItem item = actionItemRepository.findById(actionId)
                    .orElseThrow(() -> new ResourceNotFoundException("Action item not found: " + actionId));
            if ("CLOSED".equals(item.getStatus()) || "VOID".equals(item.getStatus())) {
                continue;
            }
            if (meeting.getId().equals(item.getCurrentMeetingId())) {
                continue;
            }
            item.setCurrentMeetingId(meeting.getId());
            item.setCarryCount(item.getCarryCount() + 1);
            item.setUpdatedAt(now);
            imported.add(actionItemRepository.save(item));
        }

        recordAudit(actor, "MEETING", meeting.getId(), "ACTIONS_IMPORTED", "Imported " + imported.size() + " action(s)");
        return imported;
    }

    @Transactional
    public Meeting lockMeeting(Long meetingId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        Meeting meeting = loadAndSyncMeeting(meetingId);

        if ("LOCKED".equals(meeting.getStatus())) {
            throw new MeetingLockedException("Meeting " + meeting.getMeetingCode() + " is already LOCKED");
        }

        if (isToggleEnabled("E2_LOCK_GRACE_WINDOW")) {
            meeting.setStatus("GRACE_WINDOW");
            meeting.setGraceExpiresAt(OffsetDateTime.now().plusMinutes(5));
            meeting.setLockedBy(actor.getId());
            Meeting saved = meetingRepository.save(meeting);
            recordAudit(actor, "MEETING", saved.getId(), "MEETING_GRACE_WINDOW_STARTED", "5-minute grace window started");
            return saved;
        } else {
            return doFinalizeLock(meeting, actor);
        }
    }

    @Transactional
    public Meeting abortLock(Long meetingId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        Meeting meeting = loadAndSyncMeeting(meetingId);

        if (!"GRACE_WINDOW".equals(meeting.getStatus())
                || meeting.getGraceExpiresAt() == null
                || !OffsetDateTime.now().isBefore(meeting.getGraceExpiresAt())) {
            throw new IllegalStateException("Meeting " + meeting.getMeetingCode() + " is not in an active grace window");
        }

        meeting.setStatus("DRAFT");
        meeting.setGraceExpiresAt(null);
        meeting.setLockedBy(null);
        Meeting saved = meetingRepository.save(meeting);
        recordAudit(actor, "MEETING", saved.getId(), "MEETING_LOCK_ABORTED", "Grace window aborted back to DRAFT");
        return saved;
    }

    @Transactional
    public Meeting finalizeLock(Long meetingId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        Meeting meeting = loadAndSyncMeeting(meetingId);

        if ("LOCKED".equals(meeting.getStatus())) {
            return meeting;
        }
        if (!"GRACE_WINDOW".equals(meeting.getStatus())) {
            throw new IllegalStateException("Meeting " + meeting.getMeetingCode() + " is not in GRACE_WINDOW");
        }
        return doFinalizeLock(meeting, actor);
    }

    public Meeting loadAndSyncMeeting(Long meetingId) {
        Meeting meeting = meetingRepository.findById(meetingId)
                .orElseThrow(() -> new ResourceNotFoundException("Meeting not found: " + meetingId));
        if ("GRACE_WINDOW".equals(meeting.getStatus())
                && meeting.getGraceExpiresAt() != null
                && !OffsetDateTime.now().isBefore(meeting.getGraceExpiresAt())) {
            meeting.setStatus("LOCKED");
            meeting.setLockedAt(meeting.getGraceExpiresAt());
            meeting.setGraceExpiresAt(null);
            meeting = meetingRepository.save(meeting);
        }
        return meeting;
    }

    private Meeting doFinalizeLock(Meeting meeting, User actor) {
        meeting.setStatus("LOCKED");
        meeting.setLockedAt(OffsetDateTime.now());
        meeting.setLockedBy(actor.getId());
        meeting.setGraceExpiresAt(null);
        Meeting saved = meetingRepository.save(meeting);
        recordAudit(actor, "MEETING", saved.getId(), "MEETING_LOCKED", "Meeting permanently locked");
        return saved;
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

    private boolean isToggleEnabled(String key) {
        return toggleRepository.findById(key)
                .map(AutomationToggle::getIsEnabled)
                .orElse(true);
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

    public String buildOfficialCsv(Meeting meeting, List<com.flagstoneos.api.dto.ActionItemDetailDto> actions) {
        StringBuilder sb = new StringBuilder();
        sb.append("Ref ID,Agenda Ref,Discipline,Zone / Location,Discussion Point,Action Required,Responsible Org,Action Owner,Date Raised,Target Date,Priority,Carry Count,Status,Remarks\n");
        for (var a : actions) {
            sb.append(csv(a.persistentCode())).append(',')
              .append(csv(a.agendaRef())).append(',')
              .append(csv(a.discipline())).append(',')
              .append(csv(a.zoneCode() != null ? a.zoneCode() + " (" + a.locationRef() + ")" : a.locationRef())).append(',')
              .append(csv(a.title())).append(',')
              .append(csv(a.description())).append(',')
              .append(csv(a.responsibleOrg())).append(',')
              .append(csv(a.actionOwnerName())).append(',')
              .append(csv(a.raisedDate() != null ? a.raisedDate().toString() : "")).append(',')
              .append(csv(a.dueDate() != null ? a.dueDate().toString() : "")).append(',')
              .append(csv(a.priority())).append(',')
              .append(a.carryCount() != null ? a.carryCount() : 0).append(',')
              .append(csv(a.status())).append(',')
              .append(csv(a.proofNotes())).append('\n');
        }
        return sb.toString();
    }

    private String csv(String value) {
        if (value == null) return "";
        String escaped = value.replace("\"", "\"\"");
        return "\"" + escaped + "\"";
    }
}
