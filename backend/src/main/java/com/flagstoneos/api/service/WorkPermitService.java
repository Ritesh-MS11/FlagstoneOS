package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.CreatePermitRequest;
import com.flagstoneos.api.dto.PermitOverrideRequest;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.PermitConflictException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class WorkPermitService {

    private static final List<String> ACTIVE_PERMIT_STATUSES = List.of("APPROVED", "ACTIVE");

    private final WorkPermitRepository permitRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;

    public WorkPermitService(
            WorkPermitRepository permitRepository,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.permitRepository = permitRepository;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional
    public WorkPermit requestPermit(CreatePermitRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 1);
        if (!req.windowEnd().isAfter(req.windowStart())) {
            throw new IllegalStateException("windowEnd must be after windowStart");
        }
        Zone zone = zoneRepository.findById(req.zoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + req.zoneId()));

        WorkPermit permit = new WorkPermit();
        permit.setPermitCode(generatePermitCode(zone));
        permit.setZoneId(zone.getId());
        permit.setContractorOrg(req.contractorOrg());
        permit.setWorkSummary(req.workSummary());
        permit.setWindowStart(req.windowStart());
        permit.setWindowEnd(req.windowEnd());
        permit.setRequiresPowerIsolation(req.requiresPowerIsolation());
        permit.setStatus("REQUESTED");
        permit.setRequestedBy(actor.getId());
        permit.setCreatedAt(OffsetDateTime.now());

        WorkPermit saved = permitRepository.save(permit);
        recordAudit(actor, saved.getId(), "PERMIT_REQUESTED", "Requested " + saved.getPermitCode());
        return saved;
    }

    @Transactional(noRollbackFor = PermitConflictException.class)
    public WorkPermit approvePermit(Long permitId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        WorkPermit permit = loadPermit(permitId);
        Zone zone = zoneRepository.findById(permit.getZoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + permit.getZoneId()));

        if ("APPROVED".equals(permit.getStatus()) || "ACTIVE".equals(permit.getStatus()) || "CLOSED".equals(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " is already " + permit.getStatus());
        }

        if (isToggleEnabled("E4_AUTO_HAZARD_CONFLICT")) {
            if ("ENERGIZED".equals(zone.getHazardState()) || "LOCKED_OUT".equals(zone.getHazardState())) {
                String reason = "Zone " + zone.getZoneCode() + " is currently " + zone.getHazardState();
                permit.setStatus("CONFLICT_BLOCKED");
                permit.setConflictReason(reason);
                permitRepository.save(permit);
                throw new PermitConflictException(reason);
            }

            List<WorkPermit> existingPermits = permitRepository.findByZoneIdAndStatusIn(zone.getId(), ACTIVE_PERMIT_STATUSES);
            for (WorkPermit existing : existingPermits) {
                if (!existing.getId().equals(permit.getId())
                        && existing.getWindowStart().isBefore(permit.getWindowEnd())
                        && permit.getWindowStart().isBefore(existing.getWindowEnd())) {
                    String reason = "Time window overlaps with active/approved permit " + existing.getPermitCode();
                    permit.setStatus("CONFLICT_BLOCKED");
                    permit.setConflictReason(reason);
                    permitRepository.save(permit);
                    throw new PermitConflictException(reason);
                }
            }
        }

        permit.setStatus("APPROVED");
        permit.setConflictReason(null);
        permit.setApprovedBy(actor.getId());
        WorkPermit saved = permitRepository.save(permit);
        recordAudit(actor, saved.getId(), "PERMIT_APPROVED", "Approved " + saved.getPermitCode());
        return saved;
    }

    @Transactional
    public WorkPermit overridePermit(Long permitId, PermitOverrideRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 4);
        WorkPermit permit = loadPermit(permitId);

        if ("APPROVED".equals(permit.getStatus()) || "ACTIVE".equals(permit.getStatus()) || "CLOSED".equals(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " is already " + permit.getStatus());
        }

        permit.setStatus("APPROVED");
        permit.setApprovedBy(actor.getId());
        permit.setConflictReason("OVERRIDDEN: " + req.justification());
        WorkPermit saved = permitRepository.save(permit);
        recordAudit(actor, saved.getId(), "PERMIT_MANUAL_OVERRIDE", req.justification());
        return saved;
    }

    @Transactional(noRollbackFor = PermitConflictException.class)
    public WorkPermit activatePermit(Long permitId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        WorkPermit permit = loadPermit(permitId);
        if (!"APPROVED".equals(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " must be APPROVED to activate");
        }

        boolean wasOverridden = permit.getConflictReason() != null
                && permit.getConflictReason().startsWith("OVERRIDDEN:");

        if (isToggleEnabled("E4_AUTO_HAZARD_CONFLICT") && !wasOverridden) {
            Zone zone = zoneRepository.findById(permit.getZoneId())
                    .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + permit.getZoneId()));
            if ("ENERGIZED".equals(zone.getHazardState()) || "LOCKED_OUT".equals(zone.getHazardState())) {
                String reason = "Cannot activate: Zone " + zone.getZoneCode() + " is currently " + zone.getHazardState();
                permit.setStatus("CONFLICT_BLOCKED");
                permit.setConflictReason(reason);
                permitRepository.save(permit);
                throw new PermitConflictException(reason);
            }
        }

        permit.setStatus("ACTIVE");
        WorkPermit saved = permitRepository.save(permit);
        recordAudit(actor, saved.getId(), "PERMIT_ACTIVATED", "Activated " + saved.getPermitCode());
        return saved;
    }

    @Transactional
    public WorkPermit closePermit(Long permitId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        WorkPermit permit = loadPermit(permitId);
        if (!"APPROVED".equals(permit.getStatus()) && !"ACTIVE".equals(permit.getStatus())) {
            throw new IllegalStateException("Permit " + permit.getPermitCode() + " must be APPROVED or ACTIVE to close");
        }
        permit.setStatus("CLOSED");
        WorkPermit saved = permitRepository.save(permit);
        recordAudit(actor, saved.getId(), "PERMIT_CLOSED", "Closed " + saved.getPermitCode());
        return saved;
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
        audit.setEngineName("ENGINE_4");
        audit.setEntityType("WORK_PERMIT");
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
