package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.exception.GateBlockedException;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class HandoverService {

    private static final List<String> DEFAULT_CHECKLIST = List.of(
            "Civil structure & waterproofing verified",
            "Debris cleared & safe room access confirmed",
            "MEP / Systems interface cutouts & sleeves ready"
    );

    private final ZoneHandoverRepository handoverRepository;
    private final HandoverReadinessItemRepository readinessRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;

    public HandoverService(
            ZoneHandoverRepository handoverRepository,
            HandoverReadinessItemRepository readinessRepository,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.handoverRepository = handoverRepository;
        this.readinessRepository = readinessRepository;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional(readOnly = true)
    public List<HandoverDetailDto> getAllHandoverDetails() {
        List<ZoneHandover> handovers = handoverRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
        Map<Long, Zone> zoneMap = zoneRepository.findAll().stream()
                .collect(Collectors.toMap(Zone::getId, z -> z));

        return handovers.stream()
                .map(h -> toDetailDto(h, zoneMap.get(h.getZoneId())))
                .toList();
    }

    @Transactional
    public HandoverDetailDto createHandover(CreateHandoverRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 1);
        Zone zone = loadZone(req.zoneId());

        ZoneHandover handover = new ZoneHandover();
        handover.setZoneId(zone.getId());
        handover.setFromDiscipline(req.fromDiscipline().trim().toUpperCase());
        handover.setToDiscipline(req.toDiscipline().trim().toUpperCase());
        handover.setTargetHandoverDate(req.plannedAccessDate());
        handover.setStatus("REQUESTED");
        handover.setProofNotes(req.proofNotes());
        handover.setRequestedBy(actor.getId());
        handover.setCreatedAt(OffsetDateTime.now());
        handover.setUpdatedAt(OffsetDateTime.now());

        ZoneHandover saved = handoverRepository.save(handover);

        List<String> labels = (req.readinessChecklistLabels() != null && !req.readinessChecklistLabels().isEmpty())
                ? req.readinessChecklistLabels()
                : DEFAULT_CHECKLIST;

        for (String label : labels) {
            if (label == null || label.isBlank()) continue;
            HandoverReadinessItem item = new HandoverReadinessItem();
            item.setHandoverId(saved.getId());
            item.setItemLabel(label.trim());
            item.setIsMandatory(true);
            item.setIsCompleted(false);
            readinessRepository.save(item);
        }

        syncGateBlockState(saved, zone);
        recordAudit(actor, "ZONE_HANDOVER", saved.getId(), "HANDOVER_CREATED",
                zone.getZoneCode() + ": " + saved.getFromDiscipline() + " -> " + saved.getToDiscipline());

        return toDetailDto(saved, zone);
    }

    @Transactional
    public HandoverDetailDto updateReadinessItem(
            Long handoverId,
            Long itemId,
            UpdateReadinessItemRequest req,
            Long actorUserId
    ) {
        User actor = loadActor(actorUserId, 1);
        ZoneHandover handover = loadHandover(handoverId);
        if (isFinalized(handover)) {
            throw new IllegalStateException("Cannot modify readiness checklist on finalized handover #" + handoverId);
        }

        HandoverReadinessItem item = readinessRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Readiness item not found: " + itemId));
        if (!item.getHandoverId().equals(handoverId)) {
            throw new IllegalStateException("Readiness item #" + itemId + " does not belong to handover #" + handoverId);
        }

        item.setIsCompleted(req.completed());
        item.setRemarks(req.remarks());
        item.setCompletedBy(Boolean.TRUE.equals(req.completed()) ? actor.getId() : null);
        item.setCompletedAt(Boolean.TRUE.equals(req.completed()) ? OffsetDateTime.now() : null);
        readinessRepository.save(item);

        Zone zone = loadZone(handover.getZoneId());
        syncGateBlockState(handover, zone);

        recordAudit(actor, "HANDOVER_READINESS", item.getId(), "CHECKLIST_UPDATED",
                item.getItemLabel() + " -> " + (Boolean.TRUE.equals(req.completed()) ? "CLEARED" : "PENDING"));

        return toDetailDto(handover, zone);
    }

    @Transactional(noRollbackFor = GateBlockedException.class)
    public HandoverDetailDto approveHandover(Long handoverId, Long actorUserId, String proofNotes) {
        User actor = loadActor(actorUserId, 2);
        ZoneHandover handover = loadHandover(handoverId);
        Zone zone = loadZone(handover.getZoneId());

        if (isFinalized(handover)) {
            throw new IllegalStateException("Handover " + handoverId + " is already finalized with status " + handover.getStatus());
        }
        if ("RECTIFICATION_REQUIRED".equals(handover.getStatus())) {
            throw new GateBlockedException("Handover is awaiting contractor rectification and resubmission.");
        }

        if (isToggleEnabled("E1_AUTO_GATE_LOCK")) {
            List<HandoverReadinessItem> incomplete = readinessRepository
                    .findByHandoverIdAndIsMandatoryTrueAndIsCompletedFalse(handoverId);
            if (!incomplete.isEmpty()) {
                String missing = incomplete.stream()
                        .map(HandoverReadinessItem::getItemLabel)
                        .collect(Collectors.joining("; "));
                String reason = "Mandatory readiness item(s) pending: " + missing;

                handover.setBlockReason(reason);
                handoverRepository.save(handover);
                zone.setHandoverStatus("BLOCKED");
                zone.setUpdatedAt(OffsetDateTime.now());
                zoneRepository.save(zone);

                throw new GateBlockedException(reason);
            }
        }

        LocalDate today = LocalDate.now();
        handover.setActualHandoverDate(today);
        applyDelayAttribution(handover, today, isToggleEnabled("E1_AUTO_DELAY_ATTRIBUTION"), false);

        handover.setStatus("APPROVED");
        handover.setBlockReason(null);
        handover.setApprovedBy(actor.getId());
        if (proofNotes != null && !proofNotes.isBlank()) {
            handover.setProofNotes(proofNotes);
        }
        ZoneHandover saved = handoverRepository.save(handover);

        transferZoneCustody(zone, handover.getToDiscipline());
        recordAudit(actor, "ZONE_HANDOVER", saved.getId(), "HANDOVER_APPROVED", proofNotes);

        return toDetailDto(saved, zone);
    }

    @Transactional
    public HandoverDetailDto rejectHandover(Long handoverId, Long actorUserId, RejectHandoverRequest req) {
        User actor = loadActor(actorUserId, 2);
        ZoneHandover handover = loadHandover(handoverId);
        Zone zone = loadZone(handover.getZoneId());

        if (isFinalized(handover)) {
            throw new IllegalStateException("Cannot reject finalized handover #" + handoverId);
        }

        handover.setStatus("RECTIFICATION_REQUIRED");
        handover.setRejectionReason(req.rejectionReason().trim());
        handover.setBlockReason("Returned for rectification: " + req.rejectionReason().trim());
        handover.setRejectedBy(actor.getId());
        ZoneHandover saved = handoverRepository.save(handover);

        zone.setHandoverStatus("BLOCKED");
        zone.setUpdatedAt(OffsetDateTime.now());
        zoneRepository.save(zone);

        recordAudit(actor, "ZONE_HANDOVER", saved.getId(), "HANDOVER_REJECTED", req.rejectionReason().trim());
        return toDetailDto(saved, zone);
    }

    @Transactional
    public HandoverDetailDto resubmitHandover(Long handoverId, Long actorUserId, ResubmitHandoverRequest req) {
        User actor = loadActor(actorUserId, 1);
        ZoneHandover handover = loadHandover(handoverId);
        Zone zone = loadZone(handover.getZoneId());

        if (!"RECTIFICATION_REQUIRED".equals(handover.getStatus())) {
            throw new IllegalStateException("Handover #" + handoverId + " is not in RECTIFICATION_REQUIRED status");
        }

        handover.setStatus("REQUESTED");
        handover.setRectificationNotes(req.rectificationNotes().trim());
        handover.setBlockReason(null);
        ZoneHandover saved = handoverRepository.save(handover);

        syncGateBlockState(saved, zone);
        recordAudit(actor, "ZONE_HANDOVER", saved.getId(), "HANDOVER_RESUBMITTED", req.rectificationNotes().trim());
        return toDetailDto(saved, zone);
    }

    @Transactional
    public HandoverDetailDto overrideHandover(Long handoverId, Long actorUserId, HandoverOverrideRequest request) {
        User actor = loadActor(actorUserId, 4);
        ZoneHandover handover = loadHandover(handoverId);
        Zone zone = loadZone(handover.getZoneId());

        if (isFinalized(handover)) {
            throw new IllegalStateException("Handover " + handoverId + " is already finalized with status " + handover.getStatus());
        }

        LocalDate today = LocalDate.now();
        handover.setActualHandoverDate(today);
        applyDelayAttribution(handover, today, isToggleEnabled("E1_AUTO_DELAY_ATTRIBUTION"), request.waiveDelay());

        handover.setStatus("OVERRIDDEN");
        handover.setBlockReason(null);
        handover.setApprovedBy(actor.getId());
        ZoneHandover saved = handoverRepository.save(handover);

        transferZoneCustody(zone, handover.getToDiscipline());
        recordAudit(actor, "ZONE_HANDOVER", saved.getId(), "MANUAL_OVERRIDE", request.justification());

        return toDetailDto(saved, zone);
    }

    private void syncGateBlockState(ZoneHandover handover, Zone zone) {
        if (isFinalized(handover) || "RECTIFICATION_REQUIRED".equals(handover.getStatus())) {
            return;
        }
        List<HandoverReadinessItem> incomplete = readinessRepository
                .findByHandoverIdAndIsMandatoryTrueAndIsCompletedFalse(handover.getId());

        if (!incomplete.isEmpty() && isToggleEnabled("E1_AUTO_GATE_LOCK")) {
            String missing = incomplete.stream()
                    .map(HandoverReadinessItem::getItemLabel)
                    .collect(Collectors.joining("; "));
            handover.setBlockReason("Mandatory readiness item(s) pending: " + missing);
            zone.setHandoverStatus("BLOCKED");
        } else {
            handover.setBlockReason(null);
            zone.setHandoverStatus("READY");
        }
        handoverRepository.save(handover);
        zone.setUpdatedAt(OffsetDateTime.now());
        zoneRepository.save(zone);
    }

    private HandoverDetailDto toDetailDto(ZoneHandover h, Zone zone) {
        List<HandoverReadinessItem> items = readinessRepository.findByHandoverIdOrderByIdAsc(h.getId());
        int liveDelay = computeLiveDelayDays(h);

        return new HandoverDetailDto(
                h.getId(),
                h.getZoneId(),
                zone != null ? zone.getZoneCode() : "ZONE-" + h.getZoneId(),
                zone != null ? zone.getZoneName() : "Unknown Zone",
                zone != null ? zone.getLevelName() : "",
                zone != null ? zone.getRoomNo() : "",
                zone != null ? zone.getGridNo() : "",
                zone != null ? zone.getHandoverStatus() : h.getStatus(),
                zone != null ? zone.getHazardState() : "SAFE",
                h.getFromDiscipline(),
                h.getToDiscipline(),
                h.getTargetHandoverDate(),
                h.getActualHandoverDate(),
                h.getDelayDays(),
                liveDelay,
                h.getDelayAttributedTo(),
                h.getStatus(),
                h.getBlockReason(),
                h.getRejectionReason(),
                h.getRectificationNotes(),
                h.getProofNotes(),
                h.getRequestedBy(),
                h.getApprovedBy(),
                h.getRejectedBy(),
                h.getCreatedAt(),
                items
        );
    }

    private int computeLiveDelayDays(ZoneHandover h) {
        if (isFinalized(h)) {
            return h.getDelayDays() != null ? h.getDelayDays() : 0;
        }
        LocalDate today = LocalDate.now();
        if (h.getTargetHandoverDate() != null && today.isAfter(h.getTargetHandoverDate())) {
            return (int) ChronoUnit.DAYS.between(h.getTargetHandoverDate(), today);
        }
        return 0;
    }

    private boolean isFinalized(ZoneHandover handover) {
        return "APPROVED".equals(handover.getStatus()) || "OVERRIDDEN".equals(handover.getStatus());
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
        audit.setActorEmail(actor.getEmail());
        audit.setActorName(actor.getFullName());
        audit.setActorRole(com.flagstoneos.api.auth.Role.fromTier(actor.getAuthorityTier()).name());
        audit.setEngineName("ENGINE_1");
        audit.setEntityType(entityType);
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
