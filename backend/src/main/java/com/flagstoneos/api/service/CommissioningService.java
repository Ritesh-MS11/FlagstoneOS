package com.flagstoneos.api.service;

import com.flagstoneos.api.domain.*;
import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.exception.GateBlockedException;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.PrerequisiteLockedException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.*;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class CommissioningService {

    private static final List<String> DEFAULT_STEPS = List.of(
            "Test instrument calibration certificate verified",
            "Area safety clearance & isolation confirmed",
            "Witness sign-off on test readings"
    );

    private final TcTestPackRepository testPackRepository;
    private final TcVerificationItemRepository checklistRepository;
    private final TcSnagRepository snagRepository;
    private final ZoneRepository zoneRepository;
    private final UserRepository userRepository;
    private final AutomationToggleRepository toggleRepository;
    private final GovernanceAuditRepository auditRepository;
    private final WorkPermitRepository permitRepository;

    public CommissioningService(
            TcTestPackRepository testPackRepository,
            TcVerificationItemRepository checklistRepository,
            TcSnagRepository snagRepository,
            ZoneRepository zoneRepository,
            UserRepository userRepository,
            AutomationToggleRepository toggleRepository,
            GovernanceAuditRepository auditRepository,
            WorkPermitRepository permitRepository
    ) {
        this.testPackRepository = testPackRepository;
        this.checklistRepository = checklistRepository;
        this.snagRepository = snagRepository;
        this.zoneRepository = zoneRepository;
        this.userRepository = userRepository;
        this.toggleRepository = toggleRepository;
        this.auditRepository = auditRepository;
        this.permitRepository = permitRepository;
    }

    @Transactional(readOnly = true)
    public List<TestPackDetailDto> getAllTestDetails() {
        List<TcTestPack> all = testPackRepository.findAll(Sort.by(Sort.Direction.ASC, "zoneId", "sequenceOrder", "id"));
        Map<Long, Zone> zoneMap = zoneRepository.findAll().stream()
                .collect(Collectors.toMap(Zone::getId, z -> z));
        Map<Long, TcTestPack> packMap = all.stream()
                .collect(Collectors.toMap(TcTestPack::getId, t -> t));

        return all.stream()
                .map(t -> toDetailDto(t, zoneMap.get(t.getZoneId()), packMap))
                .toList();
    }

    @Transactional
    public TestPackDetailDto createTestPack(CreateTestPackRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 2);
        String code = req.testCode().trim().toUpperCase(Locale.ROOT);
        if (testPackRepository.existsByTestCode(code)) {
            throw new IllegalStateException("Test code already exists: " + code);
        }

        Zone zone = zoneRepository.findById(req.zoneId())
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + req.zoneId()));

        String initialStatus = "READY";
        if (req.prerequisiteTestId() != null) {
            TcTestPack prereq = testPackRepository.findById(req.prerequisiteTestId())
                    .orElseThrow(() -> new ResourceNotFoundException("Prerequisite test not found: " + req.prerequisiteTestId()));
            if (!"PASSED".equals(prereq.getStatus())) {
                initialStatus = "LOCKED";
            }
        }

        TcTestPack pack = new TcTestPack();
        pack.setTestCode(code);
        pack.setZoneId(zone.getId());
        pack.setTestName(req.testName().trim());
        pack.setDiscipline(req.discipline() != null && !req.discipline().isBlank()
                ? req.discipline().trim().toUpperCase(Locale.ROOT) : "SYSTEMS");
        pack.setSequenceOrder(req.sequenceOrder() != null ? req.sequenceOrder() : 1);
        pack.setPrerequisiteTestId(req.prerequisiteTestId());
        pack.setTriggersEnergized(req.triggersEnergized());
        pack.setStatus(initialStatus);
        pack.setWitnessName(req.witnessName());
        pack.setWitnessOrg(req.witnessOrg());
        pack.setRetestCount(0);
        pack.setCreatedAt(OffsetDateTime.now());
        pack.setUpdatedAt(OffsetDateTime.now());

        TcTestPack saved = testPackRepository.save(pack);

        List<String> steps = (req.checklistSteps() != null && !req.checklistSteps().isEmpty())
                ? req.checklistSteps()
                : DEFAULT_STEPS;
        for (String step : steps) {
            if (step == null || step.isBlank()) continue;
            TcVerificationItem item = new TcVerificationItem();
            item.setTestPackId(saved.getId());
            item.setStepLabel(step.trim());
            item.setIsMandatory(true);
            item.setIsVerified(false);
            checklistRepository.save(item);
        }

        recordAudit(actor, "TC_TEST_PACK", saved.getId(), "TEST_CREATED",
                "Created " + saved.getTestCode() + " in " + zone.getZoneCode());
        return loadSingleDetail(saved.getId());
    }

    @Transactional
    public TestPackDetailDto updateChecklistItem(
            Long testId,
            Long itemId,
            UpdateTcChecklistItemRequest req,
            Long actorUserId
    ) {
        User actor = loadActor(actorUserId, 2);
        TcTestPack test = loadTest(testId);
        if ("PASSED".equals(test.getStatus())) {
            boolean hasUncheckedMandatory = !checklistRepository
                    .findByTestPackIdAndIsMandatoryTrueAndIsVerifiedFalse(testId)
                    .isEmpty();
            if (hasUncheckedMandatory) {
                test.setStatus("IN_PROGRESS");
                testPackRepository.save(test);
            } else {
                throw new IllegalStateException("Cannot modify verification checklist on PASSED test " + test.getTestCode());
            }
        }

        TcVerificationItem item = checklistRepository.findById(itemId)
                .orElseThrow(() -> new ResourceNotFoundException("Verification item not found: " + itemId));
        if (!item.getTestPackId().equals(testId)) {
            throw new IllegalStateException("Verification item #" + itemId + " does not belong to test #" + testId);
        }

        item.setIsVerified(req.verified());
        item.setRemarks(req.remarks());
        item.setVerifiedBy(Boolean.TRUE.equals(req.verified()) ? actor.getId() : null);
        item.setVerifiedAt(Boolean.TRUE.equals(req.verified()) ? OffsetDateTime.now() : null);
        checklistRepository.save(item);

        recordAudit(actor, "TC_VERIFICATION", item.getId(), "TC_CHECKLIST_UPDATED",
                item.getStepLabel() + " -> " + (Boolean.TRUE.equals(req.verified()) ? "VERIFIED" : "PENDING"));
        return loadSingleDetail(testId);
    }

    @Transactional
    public TestPackDetailDto startTest(Long testId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        TcTestPack test = loadTest(testId);

        if ("IN_PROGRESS".equals(test.getStatus()) || "PASSED".equals(test.getStatus())) {
            throw new IllegalStateException("Test " + test.getTestCode() + " is already " + test.getStatus());
        }
        if ("FAILED".equals(test.getStatus())) {
            throw new IllegalStateException("Test " + test.getTestCode() + " is FAILED. Rectify open snags and trigger Retest first.");
        }

        if (isToggleEnabled("E3_AUTO_PREREQ_LOCK") && test.getPrerequisiteTestId() != null) {
            TcTestPack prereq = loadTest(test.getPrerequisiteTestId());
            if (!"PASSED".equals(prereq.getStatus())) {
                throw new PrerequisiteLockedException(
                        "Test " + test.getTestCode() + " is locked until prerequisite " + prereq.getTestCode() + " is PASSED"
                );
            }
        }

        OffsetDateTime now = OffsetDateTime.now();
        test.setStatus("IN_PROGRESS");
        test.setExecutedAt(now);
        test.setUpdatedAt(now);
        TcTestPack saved = testPackRepository.save(test);

        if (Boolean.TRUE.equals(test.getTriggersEnergized())) {
            Zone zone = zoneRepository.findById(test.getZoneId())
                    .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + test.getZoneId()));
            zone.setHazardState("ENERGIZED");
            zone.setUpdatedAt(now);
            zoneRepository.save(zone);
        }

        recordAudit(actor, "TC_TEST_PACK", saved.getId(), "TEST_STARTED", "Started " + saved.getTestCode());
        return loadSingleDetail(saved.getId());
    }

    @Transactional
    public TestPackDetailDto completeTest(Long testId, CompleteTestRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        String result = req.result().trim().toUpperCase(Locale.ROOT);
        if (!"PASSED".equals(result) && !"FAILED".equals(result)) {
            throw new IllegalStateException("Result must be PASSED or FAILED");
        }

        TcTestPack test = loadTest(testId);
        if (!"IN_PROGRESS".equals(test.getStatus())) {
            throw new IllegalStateException("Test " + test.getTestCode() + " must be IN_PROGRESS to complete");
        }

        if ("PASSED".equals(result) && Boolean.TRUE.equals(test.getTriggersEnergized())) {
            boolean hasActivePermit = permitRepository.findAll().stream()
                    .anyMatch(p -> test.getZoneId().equals(p.getZoneId()) && "ACTIVE".equalsIgnoreCase(p.getStatus()));
            if (hasActivePermit) {
                throw new GateBlockedException("Cannot energize zone: active PTW(s) open in this zone");
            }
        }

        if ("PASSED".equals(result)) {
            List<TcVerificationItem> unverified = checklistRepository
                    .findByTestPackIdAndIsMandatoryTrueAndIsVerifiedFalse(testId);
            if (!unverified.isEmpty()) {
                String missing = unverified.stream()
                        .map(TcVerificationItem::getStepLabel)
                        .collect(Collectors.joining("; "));
                throw new IllegalStateException("Cannot PASS test: mandatory verification step(s) pending: " + missing);
            }
            long openSnags = snagRepository.findByTestPackIdOrderByIdAsc(testId).stream()
                    .filter(s -> "OPEN".equals(s.getStatus()))
                    .count();
            if (openSnags > 0) {
                throw new IllegalStateException("Cannot PASS test while " + openSnags + " OPEN snag(s) remain unrectified.");
            }
        }

        OffsetDateTime now = OffsetDateTime.now();
        test.setStatus(result);
        test.setVerifiedBy(actor.getId());
        test.setExecutedAt(now);
        test.setTestNotes(req.notes());
        test.setUpdatedAt(now);
        TcTestPack saved = testPackRepository.save(test);

        if ("PASSED".equals(result) && Boolean.TRUE.equals(test.getTriggersEnergized())) {
            boolean hasActivePermit = permitRepository.findAll().stream()
                    .anyMatch(p -> test.getZoneId().equals(p.getZoneId()) && "ACTIVE".equalsIgnoreCase(p.getStatus()));
            if (hasActivePermit) {
                throw new GateBlockedException("Cannot energize zone: active PTW(s) open in this zone");
            }
        }

        if ("PASSED".equals(result)) {
            List<TcTestPack> downstream = testPackRepository.findByPrerequisiteTestId(testId);
            for (TcTestPack child : downstream) {
                if ("LOCKED".equals(child.getStatus())) {
                    child.setStatus("READY");
                    child.setUpdatedAt(now);
                    testPackRepository.save(child);
                }
            }
        }

        clearZoneEnergizedIfIdle(test, now);

        String notes = req.notes() != null ? req.notes() : "";
        recordAudit(actor, "TC_TEST_PACK", saved.getId(), "TEST_COMPLETED", result + ": " + notes);
        return loadSingleDetail(saved.getId());
    }

    @Transactional
    public TestPackDetailDto retestPack(Long testId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        TcTestPack test = loadTest(testId);

        if (!"FAILED".equals(test.getStatus())) {
            throw new IllegalStateException("Only FAILED tests can be queued for retest.");
        }

        long openSnags = snagRepository.findByTestPackIdOrderByIdAsc(testId).stream()
                .filter(s -> "OPEN".equals(s.getStatus()))
                .count();
        if (openSnags > 0) {
            throw new IllegalStateException("Rectify all " + openSnags + " OPEN snag(s) before queuing a retest.");
        }

        test.setStatus("READY");
        test.setRetestCount((test.getRetestCount() != null ? test.getRetestCount() : 0) + 1);
        test.setUpdatedAt(OffsetDateTime.now());
        testPackRepository.save(test);

        recordAudit(actor, "TC_TEST_PACK", test.getId(), "TEST_RETEST_QUEUED",
                test.getTestCode() + " queued for Retest #" + test.getRetestCount());
        return loadSingleDetail(test.getId());
    }

    @Transactional
    public TcSnag logSnag(Long testId, LogSnagRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 2);
        TcTestPack test = loadTest(testId);

        String severity = req.severity().trim().toUpperCase(Locale.ROOT);
        if (!List.of("MINOR", "MAJOR", "CRITICAL").contains(severity)) {
            throw new IllegalStateException("Severity must be MINOR, MAJOR, or CRITICAL");
        }

        OffsetDateTime now = OffsetDateTime.now();
        TcSnag snag = new TcSnag();
        snag.setTestPackId(test.getId());
        snag.setZoneId(test.getZoneId());
        snag.setDescription(req.description().trim());
        snag.setSeverity(severity);
        snag.setStatus("OPEN");
        snag.setLoggedBy(actor.getId());
        snag.setCreatedAt(now);
        TcSnag saved = snagRepository.save(snag);

        // Decoupled from Engine 2: CRITICAL snag auto-fails IN_PROGRESS test and clears ENERGIZED state
        if ("CRITICAL".equals(severity) && isToggleEnabled("E3_AUTO_SNAG_ESCALATION")
                && "IN_PROGRESS".equals(test.getStatus())) {
            test.setStatus("FAILED");
            test.setTestNotes("Auto-failed due to CRITICAL snag #" + saved.getId() + ": " + saved.getDescription());
            test.setUpdatedAt(now);
            testPackRepository.save(test);
            clearZoneEnergizedIfIdle(test, now);
        }

        recordAudit(actor, "TC_SNAG", saved.getId(), "SNAG_LOGGED", severity + ": " + req.description());
        return saved;
    }

    @Transactional
    public TcSnag rectifySnag(Long testId, Long snagId, RectifySnagRequest req, Long actorUserId) {
        User actor = loadActor(actorUserId, 1);
        TcSnag snag = snagRepository.findById(snagId)
                .orElseThrow(() -> new ResourceNotFoundException("Snag not found: " + snagId));
        if (!snag.getTestPackId().equals(testId)) {
            throw new IllegalStateException("Snag #" + snagId + " does not belong to test #" + testId);
        }
        if ("CLOSED".equals(snag.getStatus())) {
            throw new IllegalStateException("Snag #" + snagId + " is already CLOSED");
        }

        snag.setStatus("RECTIFIED");
        snag.setRectificationNotes(req.rectificationNotes().trim());
        snag.setRectifiedBy(actor.getId());
        snag.setRectifiedAt(OffsetDateTime.now());
        TcSnag saved = snagRepository.save(snag);

        recordAudit(actor, "TC_SNAG", saved.getId(), "SNAG_RECTIFIED", req.rectificationNotes().trim());
        return saved;
    }

    @Transactional
    public TcSnag closeSnag(Long testId, Long snagId, Long actorUserId) {
        User actor = loadActor(actorUserId, 3);
        TcSnag snag = snagRepository.findById(snagId)
                .orElseThrow(() -> new ResourceNotFoundException("Snag not found: " + snagId));
        if (!snag.getTestPackId().equals(testId)) {
            throw new IllegalStateException("Snag #" + snagId + " does not belong to test #" + testId);
        }

        snag.setStatus("CLOSED");
        snag.setClosedBy(actor.getId());
        snag.setClosedAt(OffsetDateTime.now());
        TcSnag saved = snagRepository.save(snag);

        recordAudit(actor, "TC_SNAG", saved.getId(), "SNAG_CLOSED", "Verified & closed snag #" + snagId);
        return saved;
    }

    @Transactional
    public Zone deEnergizeZone(Long zoneId, Long actorUserId) {
        User actor = loadActor(actorUserId, 2);
        Zone zone = zoneRepository.findById(zoneId)
                .orElseThrow(() -> new ResourceNotFoundException("Zone not found: " + zoneId));

        if ("COMPLETED".equalsIgnoreCase(zone.getHazardState())) {
            throw new IllegalStateException("Zone " + zone.getZoneCode() + " is already COMPLETED.");
        }

        boolean hasPassedHvTest = testPackRepository.findByZoneId(zoneId).stream()
                .anyMatch(t -> Boolean.TRUE.equals(t.getTriggersEnergized())
                        && "PASSED".equalsIgnoreCase(t.getStatus()));

        if (!"ENERGIZED".equalsIgnoreCase(zone.getHazardState()) && !hasPassedHvTest) {
            throw new IllegalStateException("Zone " + zone.getZoneCode() + " is not currently ENERGIZED.");
        }

        zone.setHazardState("COMPLETED");
        zone.setUpdatedAt(OffsetDateTime.now());
        Zone saved = zoneRepository.save(zone);
        recordAudit(actor, "ZONE", saved.getId(), "ZONE_DE_ENERGIZED",
                "De-energized & completed T&C lifecycle for " + saved.getZoneCode());
        return saved;
    }

    private void clearZoneEnergizedIfIdle(TcTestPack test, OffsetDateTime now) {
        if (!Boolean.TRUE.equals(test.getTriggersEnergized())) return;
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

    private TestPackDetailDto loadSingleDetail(Long testId) {
        TcTestPack pack = loadTest(testId);
        Zone zone = zoneRepository.findById(pack.getZoneId()).orElse(null);
        Map<Long, TcTestPack> packMap = testPackRepository.findAll().stream()
                .collect(Collectors.toMap(TcTestPack::getId, t -> t));
        return toDetailDto(pack, zone, packMap);
    }

    private TestPackDetailDto toDetailDto(TcTestPack t, Zone zone, Map<Long, TcTestPack> packMap) {
        TcTestPack prereq = t.getPrerequisiteTestId() != null ? packMap.get(t.getPrerequisiteTestId()) : null;
        List<TcVerificationItem> checklist = checklistRepository.findByTestPackIdOrderByIdAsc(t.getId());
        List<TcSnag> snags = snagRepository.findByTestPackIdOrderByIdAsc(t.getId());
        long openSnags = snags.stream().filter(s -> "OPEN".equals(s.getStatus())).count();

        return new TestPackDetailDto(
                t.getId(),
                t.getTestCode(),
                t.getZoneId(),
                zone != null ? zone.getZoneCode() : "ZONE-" + t.getZoneId(),
                zone != null ? zone.getZoneName() : "Unknown Zone",
                zone != null ? zone.getLevelName() : "",
                zone != null ? zone.getRoomNo() : "",
                zone != null ? zone.getHazardState() : "SAFE",
                t.getTestName(),
                t.getDiscipline(),
                t.getSequenceOrder(),
                t.getPrerequisiteTestId(),
                prereq != null ? prereq.getTestCode() : null,
                prereq != null ? prereq.getStatus() : null,
                t.getTriggersEnergized(),
                t.getStatus(),
                t.getWitnessName(),
                t.getWitnessOrg(),
                t.getTestNotes(),
                t.getRetestCount(),
                t.getVerifiedBy(),
                t.getExecutedAt(),
                openSnags,
                checklist,
                snags
        );
    }

    private TcTestPack loadTest(Long testId) {
        return testPackRepository.findById(testId)
                .orElseThrow(() -> new ResourceNotFoundException("Test pack not found: " + testId));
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
        audit.setEngineName("ENGINE_3");
        audit.setEntityType(entityType);
        audit.setEntityId(entityId);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
