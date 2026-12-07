package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.CloseActionRequest;
import com.flagstoneos.api.dto.CreateActionItemRequest;
import com.flagstoneos.api.dto.VoidActionRequest;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.MeetingLockedException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class ActionItemService {

    private static final List<String> ACTIVE_BLOCKER_STATUSES = List.of("OPEN", "PENDING_VERIFICATION");

    private final ActionItemRepository actionItemRepository;
    private final MeetingService meetingService;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;

    public ActionItemService(
            ActionItemRepository actionItemRepository,
            MeetingService meetingService,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.actionItemRepository = actionItemRepository;
        this.meetingService = meetingService;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional
    public ActionItem createActionItem(Long meetingId, CreateActionItemRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 1);
        Meeting meeting = meetingService.loadAndSyncMeeting(meetingId);
        if (!"DRAFT".equals(meeting.getStatus())) {
            throw new MeetingLockedException("Cannot add action items to meeting with status " + meeting.getStatus());
        }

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
        item.setTitle(req.title());
        item.setDescription(req.description());
        item.setOwnerUserId(req.ownerUserId());
        item.setDueDate(req.dueDate());
        item.setCarryCount(0);
        item.setIsGateBlocker(req.isGateBlocker());
        item.setStatus("OPEN");
        item.setCreatedAt(now);
        item.setUpdatedAt(now);

        ActionItem saved = actionItemRepository.save(item);

        if (req.isGateBlocker() && zone != null && isToggleEnabled("E1_AUTO_GATE_LOCK")) {
            zone.setHandoverStatus("BLOCKED");
            zone.setUpdatedAt(now);
            zoneRepository.save(zone);
        }

        recordAudit(actor, "ACTION_ITEM", saved.getId(), "ACTION_CREATED",
                "Created " + saved.getPersistentCode() + (req.isGateBlocker() ? " [GATE BLOCKER]" : ""));
        return saved;
    }

    @Transactional
    public ActionItem closeActionItem(Long actionId, CloseActionRequest req, Long actorUserId) {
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

        syncUnblockZoneIfNeeded(saved, now);
        recordAudit(actor, "ACTION_ITEM", saved.getId(), "ACTION_CLOSED",
                req != null ? req.proofNotes() : "Closed");
        return saved;
    }

    @Transactional
    public ActionItem voidActionItem(Long actionId, VoidActionRequest req, Long actorUserId) {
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

        syncUnblockZoneIfNeeded(saved, now);
        recordAudit(actor, "ACTION_ITEM", saved.getId(), "ACTION_VOIDED", req.justification());
        return saved;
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

    private void syncUnblockZoneIfNeeded(ActionItem item, OffsetDateTime now) {
        if (!Boolean.TRUE.equals(item.getIsGateBlocker()) || item.getZoneId() == null) {
            return;
        }
        List<ActionItem> remaining = actionItemRepository.findByZoneIdAndIsGateBlockerTrueAndStatusIn(
                item.getZoneId(), ACTIVE_BLOCKER_STATUSES
        );
        if (remaining.isEmpty()) {
            zoneRepository.findById(item.getZoneId()).ifPresent(zone -> {
                if ("BLOCKED".equals(zone.getHandoverStatus())) {
                    zone.setHandoverStatus("READY");
                    zone.setUpdatedAt(now);
                    zoneRepository.save(zone);
                }
            });
        }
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
        audit.setEngineName("ENGINE_2");
        audit.setEntityType(entityType);
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
