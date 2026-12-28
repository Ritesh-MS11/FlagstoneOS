package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.PermitConflictException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class WorkPermitService {

    private static final List<String> ACTIVE_PERMIT_STATUSES = List.of("APPROVED", "ACTIVE");

    private static final List<String> DEFAULT_CHECKLIST = List.of(
            "External signed PTW reference verified at key desk",
            "Crew Safety Training ID & PPE compliance verified",
            "Area hazard state & emergency egress briefed"
    );

    // Incompatible work category pairs in the same zone during overlapping time windows
    private static final Map<String, Set<String>> CONFLICT_MATRIX = Map.of(
            "HOT_WORK", Set.of("CONFINED_SPACE", "ELECTRICAL", "ISOLATION_LOTO"),
            "CONFINED_SPACE", Set.of("HOT_WORK", "WORKING_AT_HEIGHT"),
            "ELECTRICAL", Set.of("HOT_WORK", "ISOLATION_LOTO"),
            "ISOLATION_LOTO", Set.of("ELECTRICAL", "HOT_WORK"),
            "WORKING_AT_HEIGHT", Set.of("CONFINED_SPACE", "GENERAL_ACCESS"),
            "GENERAL_ACCESS", Set.of("WORKING_AT_HEIGHT")
    );

    private final WorkPermitRepository permitRepository;
    private final PtwChecklistItemRepository checklistRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;

    public WorkPermitService(
            WorkPermitRepository permitRepository,
            PtwChecklistItemRepository checklistRepository,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.permitRepository = permitRepository;
        this.checklistRepository = checklistRepository;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional(readOnly = true)
    public List<WorkPermitDetailDto> getAllPermitDetails() {
        List<WorkPermit> permits = permitRepository.findAll(Sort.by(Sort.Direction.DESC, "id"));
        Map<Long, Zone> zoneMap = zoneRepository.findAll().stream()
                .collect(Collectors.toMap(Zone::getId, z -> z));

        return permits.stream()
                .map(p -> toDetailDto(p, zoneMap.get(p.getZoneId())))
                .toList();
    }

    @Transactional
    public WorkPermitDetailDto requestPermit(CreatePermitRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 1);
        if (!req.windowEnd().isAfter(req.windowStart())) {
            throw new IllegalStateException("windowEnd must be after windowStart");
        }
        Zone zone = zoneRepository.findById(req.zoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + req.zoneId()));

        OffsetDateTime now = OffsetDateTime.now();
        WorkPermit permit = new WorkPermit();
        permit.setPermitCode(generatePermitCode(zone));
        permit.setZoneId(zone.getId());
        permit.setAccessMode(req.accessMode() != null && !req.accessMode().isBlank()
                ? req.accessMode().trim().toUpperCase(Locale.ROOT) : "CONTROL_ROOM_LOG");
        permit.setExternalPermitRef(req.externalPermitRef() != null ? req.externalPermitRef().trim() : null);
        permit.setWorkCategory(req.workCategory() != null && !req.workCategory().isBlank()
                ? req.workCategory().trim().toUpperCase(Locale.ROOT) : "GENERAL_ACCESS");
        permit.setContractorOrg(req.contractorOrg().trim());
        permit.setCrewLeadName(req.crewLeadName() != null ? req.crewLeadName().trim() : actor.getFullName());
        permit.setSafetyTrainingId(req.safetyTrainingId() != null ? req.safetyTrainingId().trim() : null);
        permit.setCrewCount(req.crewCount() != null && req.crewCount() > 0 ? req.crewCount() : 1);
        permit.setWorkSummary(req.workSummary().trim());
        permit.setWindowStart(req.windowStart());
        permit.setWindowEnd(req.windowEnd());
        permit.setRequiresPowerIsolation(req.requiresPowerIsolation());
        permit.setStatus("REQUESTED");
        permit.setRequestedBy(actor.getId());
        permit.setCreatedAt(now);
        permit.setUpdatedAt(now);

        WorkPermit saved = permitRepository.save(permit);

        List<String> labels = (req.preEntryChecklistLabels() != null && !req.preEntryChecklistLabels().isEmpty())
                ? req.preEntryChecklistLabels()
                : DEFAULT_CHECKLIST;
        for (String label : labels) {
            if (label == null || label.isBlank()) continue;
            PtwChecklistItem item = new PtwChecklistItem();
            item.setPermitId(saved.getId());
            item.setCheckLabel(label.trim());
            item.setIsMandatory(true);
            item.setIsVerified(false);
            checklistRepository.save(item);
        }

        recordAudit(actor, saved.getId(), "PERMIT_LOGGED",
                "Logged " + saved.getPermitCode() + " [" + saved.getWorkCategory() + "]");
        return toDetailDto(saved, zone);
    }

    @Transactional
    public WorkPermitDetailDto updateChecklistItem(
            Long permitId,
            Long itemId,
            UpdatePtwChecklistRequest req,
            Long actorUserId
    ) {
        User actor = loadActor(actorUserId, 2);
        WorkPermit permit = loadPermit(permitId);
        if ("CLOSED".equals(permit.getStatus()) || "REVOKED".equals(permit.getStatus())) {
            throw new IllegalStateException("Cannot modify checklist on " + permit.getStatus() + " permit " + permit.getPermitCode());
        }

        PtwChecklistItem item = checklistRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Checklist item not found: " + itemId));
        if (!item.getPermitId().equals(permitId)) {
            throw new IllegalStateException("Checklist item #" + itemId + " does not belong to permit #" + permitId);
        }

        item.setIsVerified(req.verified());
        item.setRemarks(req.remarks());
        item.setVerifiedBy(Boolean.TRUE.equals(req.verified()) ? actor.getId() : null);
        item.setVerifiedAt(Boolean.TRUE.equals(req.verified()) ? OffsetDateTime.now() : null);
        checklistRepository.save(item);

        Zone zone = zoneRepository.findById(permit.getZoneId()).orElse(null);
        recordAudit(actor, permit.getId(), "PTW_CHECKLIST_UPDATED",
                item.getCheckLabel() + " -> " + (Boolean.TRUE.equals(req.verified()) ? "VERIFIED" : "PENDING"));
        return toDetailDto(permit, zone);
    }

    @Transactional(noRollbackFor = PermitConflictException.class)
    public WorkPermitDetailDto approvePermit(Long permitId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        WorkPermit permit = loadPermit(permitId);
        Zone zone = zoneRepository.findById(permit.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + permit.getZoneId()));

        if (List.of("APPROVED", "ACTIVE", "CLOSED", "REVOKED").contains(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " is already " + permit.getStatus());
        }

        if (isToggleEnabled("E4_AUTO_HAZARD_CONFLICT")) {
            checkHazardAndMatrixConflicts(permit, zone);
        }

        permit.setStatus("APPROVED");
        permit.setConflictReason(null);
        permit.setApprovedBy(actor.getId());
        permit.setUpdatedAt(OffsetDateTime.now());
        WorkPermit saved = permitRepository.save(permit);

        recordAudit(actor, saved.getId(), "PERMIT_APPROVED", "Approved " + saved.getPermitCode());
        return toDetailDto(saved, zone);
    }

    @Transactional
    public WorkPermitDetailDto overridePermit(Long permitId, PermitOverrideRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 4);
        WorkPermit permit = loadPermit(permitId);
        Zone zone = zoneRepository.findById(permit.getZoneId()).orElse(null);

        if (List.of("APPROVED", "ACTIVE", "CLOSED", "REVOKED").contains(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " is already " + permit.getStatus());
        }

        permit.setStatus("APPROVED");
        permit.setApprovedBy(actor.getId());
        permit.setConflictReason("OVERRIDDEN: " + req.justification().trim());
        permit.setUpdatedAt(OffsetDateTime.now());
        WorkPermit saved = permitRepository.save(permit);

        recordAudit(actor, saved.getId(), "PERMIT_MANUAL_OVERRIDE", req.justification().trim());
        return toDetailDto(saved, zone);
    }

    @Transactional(noRollbackFor = PermitConflictException.class)
    public WorkPermitDetailDto activatePermit(Long permitId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        WorkPermit permit = loadPermit(permitId);
        Zone zone = zoneRepository.findById(permit.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + permit.getZoneId()));

        if (!"APPROVED".equals(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " must be APPROVED to activate");
        }

        List<PtwChecklistItem> unverified = checklistRepository
                .findByPermitIdAndIsMandatoryTrueAndIsVerifiedFalse(permitId);
        if (!unverified.isEmpty()) {
            String missing = unverified.stream()
                    .map(PtwChecklistItem::getCheckLabel)
                    .collect(Collectors.joining("; "));
            throw new IllegalStateException("Cannot activate permit: mandatory pre-entry check(s) pending: " + missing);
        }

        boolean wasOverridden = permit.getConflictReason() != null
                && permit.getConflictReason().startsWith("OVERRIDDEN:");

        if (isToggleEnabled("E4_AUTO_HAZARD_CONFLICT") && !wasOverridden) {
            if ("ENERGIZED".equals(zone.getHazardState()) || "LOCKED_OUT".equals(zone.getHazardState())) {
                String reason = "Cannot activate: Zone " + zone.getZoneCode() + " is currently " + zone.getHazardState();
                permit.setStatus("CONFLICT_BLOCKED");
                permit.setConflictReason(reason);
                permitRepository.save(permit);
                throw new PermitConflictException(reason);
            }
        }

        OffsetDateTime now = OffsetDateTime.now();
        permit.setStatus("ACTIVE");
        permit.setActivatedAt(now);
        permit.setUpdatedAt(now);
        WorkPermit saved = permitRepository.save(permit);

        recordAudit(actor, saved.getId(), "PERMIT_ACTIVATED", "Activated " + saved.getPermitCode());
        return toDetailDto(saved, zone);
    }

    @Transactional
    public WorkPermitDetailDto closePermit(Long permitId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        WorkPermit permit = loadPermit(permitId);
        Zone zone = zoneRepository.findById(permit.getZoneId()).orElse(null);

        if (!"APPROVED".equals(permit.getStatus()) && !"ACTIVE".equals(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " must be APPROVED or ACTIVE to close");
        }

        OffsetDateTime now = OffsetDateTime.now();
        permit.setStatus("CLOSED");
        permit.setClosedAt(now);
        permit.setUpdatedAt(now);
        WorkPermit saved = permitRepository.save(permit);

        recordAudit(actor, saved.getId(), "PERMIT_CLOSED", "Closed " + saved.getPermitCode());
        return toDetailDto(saved, zone);
    }

    @Transactional
    public WorkPermitDetailDto emergencyRevoke(Long permitId, EmergencyRevokeRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        WorkPermit permit = loadPermit(permitId);
        Zone zone = zoneRepository.findById(permit.getZoneId()).orElse(null);

        if (!"APPROVED".equals(permit.getStatus()) && !"ACTIVE".equals(permit.getStatus())) {
            throw new IllegalStateException("Only APPROVED or ACTIVE permits can be emergency-revoked.");
        }

        OffsetDateTime now = OffsetDateTime.now();
        permit.setStatus("REVOKED");
        permit.setRevokedAt(now);
        permit.setRevokedBy(actor.getId());
        permit.setRevokeReason(req.reason().trim());
        permit.setUpdatedAt(now);
        WorkPermit saved = permitRepository.save(permit);

        recordAudit(actor, saved.getId(), "EMERGENCY_REVOKE",
                "Emergency revoked " + saved.getPermitCode() + ": " + req.reason().trim());
        return toDetailDto(saved, zone);
    }

    private void checkHazardAndMatrixConflicts(WorkPermit permit, Zone zone) {
        if ("ENERGIZED".equals(zone.getHazardState()) || "LOCKED_OUT".equals(zone.getHazardState())) {
            String reason = "LIVE HAZARD INTERLOCK: Zone " + zone.getZoneCode() + " is currently " + zone.getHazardState();
            permit.setStatus("CONFLICT_BLOCKED");
            permit.setConflictReason(reason);
            permitRepository.save(permit);
            throw new PermitConflictException(reason);
        }

        List<WorkPermit> existingPermits = permitRepository.findByZoneIdAndStatusIn(zone.getId(), ACTIVE_PERMIT_STATUSES);
        for (WorkPermit existing : existingPermits) {
            if (existing.getId().equals(permit.getId())) continue;
            boolean overlaps = existing.getWindowStart().isBefore(permit.getWindowEnd())
                    && permit.getWindowStart().isBefore(existing.getWindowEnd());
            if (!overlaps) continue;

            boolean isolationConflict = Boolean.TRUE.equals(permit.getRequiresPowerIsolation())
                    || Boolean.TRUE.equals(existing.getRequiresPowerIsolation());
            Set<String> incompatible = CONFLICT_MATRIX.getOrDefault(permit.getWorkCategory(), Set.of());
            boolean categoryConflict = incompatible.contains(existing.getWorkCategory());

            if (isolationConflict || categoryConflict) {
                String reason = categoryConflict
                        ? "CONFLICT MATRIX: " + permit.getWorkCategory() + " conflicts with overlapping "
                          + existing.getWorkCategory() + " permit " + existing.getPermitCode()
                        : "ISOLATION CONFLICT: Time window overlaps with power-isolation permit " + existing.getPermitCode();
                permit.setStatus("CONFLICT_BLOCKED");
                permit.setConflictReason(reason);
                permitRepository.save(permit);
                throw new PermitConflictException(reason);
            }
        }
    }

    private WorkPermitDetailDto toDetailDto(WorkPermit p, Zone zone) {
        List<PtwChecklistItem> items = checklistRepository.findByPermitIdOrderByIdAsc(p.getId());
        return new WorkPermitDetailDto(
                p.getId(),
                p.getPermitCode(),
                p.getZoneId(),
                zone != null ? zone.getZoneCode() : "ZONE-" + p.getZoneId(),
                zone != null ? zone.getZoneName() : "Unknown Zone",
                zone != null ? zone.getLevelName() : "",
                zone != null ? zone.getRoomNo() : "",
                zone != null ? zone.getHazardState() : "SAFE",
                p.getAccessMode(),
                p.getExternalPermitRef(),
                p.getWorkCategory(),
                p.getContractorOrg(),
                p.getCrewLeadName(),
                p.getSafetyTrainingId(),
                p.getCrewCount(),
                p.getWorkSummary(),
                p.getWindowStart(),
                p.getWindowEnd(),
                p.getRequiresPowerIsolation(),
                p.getStatus(),
                p.getConflictReason(),
                p.getActivatedAt(),
                p.getClosedAt(),
                p.getRevokedAt(),
                p.getRevokedBy(),
                p.getRevokeReason(),
                p.getRequestedBy(),
                p.getApprovedBy(),
                p.getCreatedAt(),
                items
        );
    }

    private String generatePermitCode(Zone zone) {
        String segment = zone.getZoneCode().split("-")[0];
        String prefix = "PTW-" + segment + "-";
        long seq = permitRepository.countByPermitCodeStartingWith(prefix) + 1;
        String candidate = String.format("%s%03d", prefix, seq);
        while (permitRepository.existsByPermitCode(candidate)) {
            seq++;
            candidate = String.format("%s%03d", prefix, seq);
        }
        return candidate;
    }

    private WorkPermit loadPermit(Long permitId) {
        return permitRepository.findById(permitId)
                .orElseThrow(() -> new ResourceNotFoundException("Work permit not found: " + permitId));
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

    private void recordAudit(User actor, Long entityId, String actionType, String justification) {
        GovernanceAudit audit = new GovernanceAudit();
        audit.setActorUserId(actor.getId());
        audit.setActorTier(actor.getAuthorityTier());
        audit.setActorEmail(actor.getEmail());
        audit.setActorName(actor.getFullName());
        audit.setActorRole(com.flagstoneos.api.auth.Role.fromTier(actor.getAuthorityTier()).name());
        audit.setEngineName("ENGINE_4");
        audit.setEntityType("WORK_PERMIT");
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
