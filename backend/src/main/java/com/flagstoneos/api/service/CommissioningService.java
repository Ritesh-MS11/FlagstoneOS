package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.CompleteTestRequest;
import com.flagstoneos.api.dto.CreateActionItemRequest;
import com.flagstoneos.api.dto.LogSnagRequest;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.PrerequisiteLockedException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class CommissioningService {

    private final TcTestPackRepository testPackRepository;
    private final TcSnagRepository snagRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final MeetingRepository meetingRepository;
    private final ActionItemService actionItemService;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;

    public CommissioningService(
            TcTestPackRepository testPackRepository,
            TcSnagRepository snagRepository,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            MeetingRepository meetingRepository,
            ActionItemService actionItemService,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.testPackRepository = testPackRepository;
        this.snagRepository = snagRepository;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.meetingRepository = meetingRepository;
        this.actionItemService = actionItemService;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
    }

    @Transactional
    public TcTestPack startTest(Long testId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        TcTestPack test = testPackRepository.findById(testId)
                .orElseThrow(() -> new ResourceNotFoundException("Test pack not found: " + testId));

        if ("IN_PROGRESS".equals(test.getStatus()) || "PASSED".equals(test.getStatus())) {
            throw new IllegalStateException("Test " + test.getTestCode() + " is already " + test.getStatus());
        }

        if (isToggleEnabled("E3_AUTO_PREREQ_LOCK") && test.getPrerequisiteTestId() != null) {
            TcTestPack prereq = testPackRepository.findById(test.getPrerequisiteTestId())
                    .orElseThrow(() -> new ResourceNotFoundException("Prerequisite test not found: " + test.getPrerequisiteTestId()));
            if (!"PASSED".equals(prereq.getStatus())) {
                throw new PrerequisiteLockedException(
                        "Test " + test.getTestCode() + " is locked until prerequisite " + prereq.getTestCode() + " is PASSED"
                );
            }
        }

        OffsetDateTime now = OffsetDateTime.now();
        test.setStatus("IN_PROGRESS");
        test.setExecutedAt(now);
        TcTestPack saved = testPackRepository.save(test);

        if (Boolean.TRUE.equals(test.getTriggersEnergized())) {
            Zone zone = zoneRepository.findById(test.getZoneId())
                    .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + test.getZoneId()));
            zone.setHazardState("ENERGIZED");
            zone.setUpdatedAt(now);
            zoneRepository.save(zone);
        }

        recordAudit(actor, "TC_TEST_PACK", saved.getId(), "TEST_STARTED", "Started " + saved.getTestCode());
        return saved;
    }

    @Transactional
    public TcTestPack completeTest(Long testId, CompleteTestRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        String result = req.result().trim().toUpperCase(Locale.ROOT);
        if (!"PASSED".equals(result) && !"FAILED".equals(result)) {
            throw new IllegalStateException("Result must be PASSED or FAILED");
        }

        TcTestPack test = testPackRepository.findById(testId)
                .orElseThrow(() -> new ResourceNotFoundException("Test pack not found: " + testId));
        if (!"IN_PROGRESS".equals(test.getStatus())) {
            throw new IllegalStateException("Test " + test.getTestCode() + " must be IN_PROGRESS to complete");
        }

        OffsetDateTime now = OffsetDateTime.now();
        test.setStatus(result);
        test.setVerifiedBy(actor.getId());
        test.setExecutedAt(now);
        TcTestPack saved = testPackRepository.save(test);

        if ("PASSED".equals(result)) {
            List<TcTestPack> downstream = testPackRepository.findByPrerequisiteTestId(testId);
            for (TcTestPack child : downstream) {
                if ("LOCKED".equals(child.getStatus())) {
                    child.setStatus("READY");
                    testPackRepository.save(child);
                }
            }
        }

        if (Boolean.TRUE.equals(test.getTriggersEnergized())) {
            List<TcTestPack> stillEnergizing = testPackRepository.findByZoneIdAndTriggersEnergizedTrueAndStatus(
                    test.getZoneId(), "IN_PROGRESS"
            );
            if (stillEnergizing.isEmpty()) {
                zoneRepository.findById(test.getZoneId()).ifPresent(zone -> {
                    if ("ENERGIZED".equals(zone.getHazardState())) {
                        zone.setHazardState("SAFE");
                        zone.setUpdatedAt(now);
                        zoneRepository.save(zone);
                    }
                });
            }
        }

        String notes = req.notes() != null ? req.notes() : "";
        recordAudit(actor, "TC_TEST_PACK", saved.getId(), "TEST_COMPLETED", result + ": " + notes);
        return saved;
    }

    @Transactional
    public TcSnag logSnag(Long testId, LogSnagRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 2);
        TcTestPack test = testPackRepository.findById(testId)
                .orElseThrow(() -> new ResourceNotFoundException("Test pack not found: " + testId));

        String severity = req.severity().trim().toUpperCase(Locale.ROOT);
        if (!List.of("MINOR", "MAJOR", "CRITICAL").contains(severity)) {
            throw new IllegalStateException("Severity must be MINOR, MAJOR, or CRITICAL");
        }
        TcSnag snag = new TcSnag();
        snag.setTestPackId(test.getId());
        snag.setZoneId(test.getZoneId());
        snag.setDescription(req.description());
        snag.setSeverity(severity);
        snag.setStatus("OPEN");
        snag.setLoggedBy(actor.getId());
        snag.setCreatedAt(OffsetDateTime.now());
        TcSnag saved = snagRepository.save(snag);

        if ("CRITICAL".equals(severity) && isToggleEnabled("E3_AUTO_SNAG_ESCALATION")) {
            Meeting targetMeeting = meetingRepository.findTopByStatusOrderByIdDesc("DRAFT")
                    .orElseGet(() -> {
                        Meeting esc = new Meeting();
                        esc.setMeetingCode("ESC-" + LocalDate.now() + "-" + saved.getId());
                        esc.setTitle("Auto-Escalated Critical Snag Log");
                        esc.setMeetingDate(LocalDate.now());
                        esc.setStatus("DRAFT");
                        esc.setCreatedBy(actor.getId());
                        esc.setCreatedAt(OffsetDateTime.now());
                        return meetingRepository.save(esc);
                    });

            CreateActionItemRequest actionReq = new CreateActionItemRequest(
                    test.getZoneId(),
                    "[CRITICAL SNAG] " + test.getTestCode(),
                    req.description(),
                    actor.getId(),
                    LocalDate.now().plusDays(2),
                    true
            );
            ActionItem escalated = actionItemService.createActionItem(targetMeeting.getId(), actionReq, actor.getId());
            saved.setEscalatedActionId(escalated.getId());
            snagRepository.save(saved);
        }

        recordAudit(actor, "TC_SNAG", saved.getId(), "SNAG_LOGGED", severity + ": " + req.description());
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
        audit.setEngineName("ENGINE_3");
        audit.setEntityType(entityType);
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
