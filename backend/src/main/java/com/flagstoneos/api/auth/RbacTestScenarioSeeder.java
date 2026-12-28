package com.flagstoneos.api.auth;

import com.flagstoneos.api.domain.GovernanceAudit;
import com.flagstoneos.api.domain.User;
import com.flagstoneos.api.domain.WorkPermit;
import com.flagstoneos.api.domain.Zone;
import com.flagstoneos.api.repository.GovernanceAuditRepository;
import com.flagstoneos.api.repository.UserRepository;
import com.flagstoneos.api.repository.WorkPermitRepository;
import com.flagstoneos.api.repository.ZoneRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

import java.time.OffsetDateTime;

@Configuration
@Profile({"dev", "local"})
public class RbacTestScenarioSeeder {

    @Bean
    CommandLineRunner seedRbacScenarios(
            UserRepository userRepo,
            ZoneRepository zoneRepo,
            WorkPermitRepository permitRepo,
            GovernanceAuditRepository auditRepo
    ) {
        return args -> {
            User director = userRepo.findByEmailIgnoreCase("director@flagstone.io").orElse(null);
            User safety = userRepo.findByEmailIgnoreCase("safety@flagstone.io").orElse(null);
            User contractor = userRepo.findByEmailIgnoreCase("contractor@flagstone.io").orElse(null);

            if (director == null || safety == null || contractor == null) {
                return;
            }

            // 1. Seed RBAC Test Zones idempotently
            seedZoneIfMissing(zoneRepo, "STN-04-CONCOURSE", "Station 04 Concourse", "Corridor North", "B1 - Concourse", "RM-C04-01", "G-04", "CIVIL", "IN_PROGRESS", "SAFE");
            seedZoneIfMissing(zoneRepo, "STN-02-PLATFORM", "Station 02 Platform (L&T MEP)", "Corridor Central", "B2 - Platform", "RM-P02-01", "G-02", "MEP", "IN_PROGRESS", "SAFE");
            seedZoneIfMissing(zoneRepo, "STN-09-DEPOT", "Station 09 Depot (Siemens Systems)", "Corridor South", "G - Depot", "RM-D09-01", "G-09", "SYSTEMS", "IN_PROGRESS", "SAFE");

            Zone z25kv1 = seedZoneIfMissing(zoneRepo, "ZONE-25KV-01", "25kV Traction Sub-Station 01", "Traction East", "B2 - Track Level", "RM-TR-01", "G-11", "TRACTION", "APPROVED", "SAFE");
            Zone z25kv2 = seedZoneIfMissing(zoneRepo, "ZONE-25KV-02", "25kV Traction Sub-Station 02", "Traction West", "B2 - Track Level", "RM-TR-02", "G-12", "TRACTION", "APPROVED", "SAFE");
            seedZoneIfMissing(zoneRepo, "ZONE-25KV-03", "25kV Traction Sub-Station 03 (Ready)", "Traction Central", "B2 - Track Level", "RM-TR-03", "G-13", "TRACTION", "APPROVED", "SAFE");

            // 2. Seed PTW Test Scenarios idempotently
            seedPermitIfMissing(permitRepo, "PTW-TEST-01", z25kv1.getId(), contractor.getId(), "L&T MEP Crew", "Cable tray termination", "REQUESTED");
            seedPermitIfMissing(permitRepo, "PTW-TEST-02", z25kv2.getId(), contractor.getId(), "L&T HV Crew", "25kV busbar inspection", "ACTIVE");

            // 3. Seed baseline Governance Audit entries if fewer than 3 exist
            if (auditRepo.count() < 3) {
                seedAudit(auditRepo, director.getId(), director.getAuthorityTier(), "ENGINE_1", "HANDOVER", 1L, "SEEDED_REVIEW", "Initial RBAC test scenario baseline");
                seedAudit(auditRepo, safety.getId(), safety.getAuthorityTier(), "ENGINE_4", "WORK_PERMIT", 2L, "PTW_ISSUED", "Active PTW interlock seeded on ZONE-25KV-02");
                seedAudit(auditRepo, director.getId(), director.getAuthorityTier(), "GOVERNANCE", "AUTOMATION_TOGGLE", 0L, "BASELINE_VERIFIED", "Automation matrix baseline verified");
            }
        };
    }

    private Zone seedZoneIfMissing(
            ZoneRepository repo,
            String code,
            String name,
            String corridor,
            String level,
            String roomNo,
            String gridNo,
            String discipline,
            String handoverStatus,
            String hazardState
    ) {
        return repo.findByZoneCode(code).orElseGet(() -> {
            Zone z = new Zone();
            z.setZoneCode(code);
            z.setZoneName(name);
            z.setCorridorSection(corridor);
            z.setLevelName(level);
            z.setRoomNo(roomNo);
            z.setGridNo(gridNo);
            z.setCurrentCustodyDiscipline(discipline);
            z.setHandoverStatus(handoverStatus);
            z.setHazardState(hazardState);
            return repo.save(z);
        });
    }

    private void seedPermitIfMissing(
            WorkPermitRepository repo,
            String permitCode,
            Long zoneId,
            Long requesterId,
            String teamName,
            String scope,
            String status
    ) {
        boolean exists = repo.findAll().stream().anyMatch(p -> permitCode.equals(p.getPermitCode()));
        if (!exists) {
            WorkPermit p = new WorkPermit();
            p.setPermitCode(permitCode);
            p.setZoneId(zoneId);
            p.setRequestedBy(requesterId);
            p.setContractorOrg(teamName);
            p.setWorkSummary(scope);
            p.setWorkCategory("ELECTRICAL_HV");
            p.setStatus(status);
            p.setWindowStart(OffsetDateTime.now());
            p.setWindowEnd(OffsetDateTime.now().plusHours(8));
            repo.save(p);
        }
    }

    private void seedAudit(
            GovernanceAuditRepository repo,
            Long actorId,
            Short actorTier,
            String engineName,
            String entityType,
            Long entityId,
            String actionType,
            String justification
    ) {
        GovernanceAudit a = new GovernanceAudit();
        a.setActorUserId(actorId);
        a.setActorTier(actorTier);
        a.setEngineName(engineName);
        a.setEntityType(entityType);
        a.setEntityId(entityId);
        a.setActionType(actionType);
        a.setJustification(justification);
        a.setCreatedAt(OffsetDateTime.now());
        repo.save(a);
    }
}
