package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.HandoverOverrideRequest;
import com.flagstoneos.api.exception.GateBlockedException;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.stream.Collectors;

@Service
public class HandoverService {

    private static final List<String> ACTIVE_BLOCKER_STATUSES = List.of("OPEN", "PENDING_VERIFICATION");

    private final ZoneHandoverRepository handoverRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final ActionItemRepository actionItemRepository;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;

    public HandoverService(
            ZoneHandoverRepository handoverRepository,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            ActionItemRepository actionItemRepository,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.handoverRepository = handoverRepository;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.actionItemRepository = actionItemRepository;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional(noRollbackFor = GateBlockedException.class)
    public ZoneHandover approveHandover(Long handoverId, Long actorUserId, String proofNotes) {
        User actor = loadActor(actorUserId, 3);
        ZoneHandover handover = loadHandover(handoverId);
        Zone zone = loadZone(handover.getZoneId());

        if ("APPROVED".equals(handover.getStatus()) || "OVERRIDDEN".equals(handover.getStatus())) {
            throw new IllegalStateException("Handover " + handoverId + " is already finalized with status " + handover.getStatus());
        }

        if (isToggleEnabled("E1_AUTO_GATE_LOCK")) {
            List<ActionItem> blockers = actionItemRepository.findByZoneIdAndIsGateBlockerTrueAndStatusIn(
                    zone.getId(), ACTIVE_BLOCKER_STATUSES
            );
            if (!blockers.isEmpty()) {
                zone.setHandoverStatus("BLOCKED");
                zone.setUpdatedAt(OffsetDateTime.now());
                zoneRepository.save(zone);

                String codes = blockers.stream()
                        .map(ActionItem::getPersistentCode)
                        .collect(Collectors.joining(", "));
                throw new GateBlockedException("Handover blocked by open MoM gate-blocker(s): " + codes);
            }
        }

        LocalDate today = LocalDate.now();
        handover.setActualHandoverDate(today);
        applyDelayAttribution(handover, today, isToggleEnabled("E1_AUTO_DELAY_ATTRIBUTION"), false);

        handover.setStatus("APPROVED");
        handover.setApprovedBy(actor.getId());
        if (proofNotes != null && !proofNotes.isBlank()) {
            handover.setProofNotes(proofNotes);
        }
        ZoneHandover saved = handoverRepository.save(handover);

        transferZoneCustody(zone, handover.getToDiscipline());
        recordAudit(actor, "ZONE_HANDOVER", saved.getId(), "HANDOVER_APPROVED", proofNotes);

        return saved;
    }

    @Transactional
    public ZoneHandover overrideHandover(Long handoverId, Long actorUserId, HandoverOverrideRequest request) {
        User actor = loadActor(actorUserId, 4);
        ZoneHandover handover = loadHandover(handoverId);
        Zone zone = loadZone(handover.getZoneId());

        if ("APPROVED".equals(handover.getStatus()) || "OVERRIDDEN".equals(handover.getStatus())) {
            throw new IllegalStateException("Handover " + handoverId + " is already finalized with status " + handover.getStatus());
        }

        LocalDate today = LocalDate.now();
        handover.setActualHandoverDate(today);
        applyDelayAttribution(handover, today, isToggleEnabled("E1_AUTO_DELAY_ATTRIBUTION"), request.waiveDelay());

        handover.setStatus("OVERRIDDEN");
        handover.setApprovedBy(actor.getId());
        ZoneHandover saved = handoverRepository.save(handover);

        transferZoneCustody(zone, handover.getToDiscipline());
        recordAudit(actor, "ZONE_HANDOVER", saved.getId(), "MANUAL_OVERRIDE", request.justification());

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

    private ZoneHandover loadHandover(Long handoverId) {
        return handoverRepository.findById(handoverId)
                .orElseThrow(() -> new ResourceNotFoundException("Handover not found: " + handoverId));
    }

    private Zone loadZone(Long zoneId) {
        return zoneRepository.findById(zoneId)
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + zoneId));
    }

    private boolean isToggleEnabled(String key) {
        return toggleRepository.findById(key)
                .map(AutomationToggle::getIsEnabled)
                .orElse(true);
    }

    private void applyDelayAttribution(ZoneHandover handover, LocalDate actualDate, boolean autoDelayEnabled, boolean waiveDelay) {
        if (waiveDelay) {
            handover.setDelayDays(0);
            handover.setDelayAttributedTo("WAIVED_BY_LEAD");
            return;
        }
        if (autoDelayEnabled && actualDate.isAfter(handover.getTargetHandoverDate())) {
            int days = (int) ChronoUnit.DAYS.between(handover.getTargetHandoverDate(), actualDate);
            handover.setDelayDays(days);
            handover.setDelayAttributedTo(handover.getFromDiscipline());
        } else {
            handover.setDelayDays(0);
            handover.setDelayAttributedTo(null);
        }
    }

    private void transferZoneCustody(Zone zone, String toDiscipline) {
        zone.setCurrentCustodyDiscipline(toDiscipline);
        zone.setHandoverStatus("APPROVED");
        zone.setUpdatedAt(OffsetDateTime.now());
        zoneRepository.save(zone);
    }

    private void recordAudit(User actor, String entityType, Long entityId, String actionType, String justification) {
        GovernanceAudit audit = new GovernanceAudit();
        audit.setActorUserId(actor.getId());
        audit.setActorTier(actor.getAuthorityTier());
        audit.setEngineName("ENGINE_1");
        audit.setEntityType(entityType);
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
