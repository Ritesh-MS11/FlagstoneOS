package com.flagstoneos.api.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "tc_test_packs")
public class TcTestPack {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "test_code", nullable = false, unique = true, length = 40)
    private String testCode;

    @Column(name = "zone_id", nullable = false)
    private Long zoneId;

    @Column(name = "test_name", nullable = false, length = 200)
    private String testName;

    @Column(name = "prerequisite_test_id")
    private Long prerequisiteTestId;

    @Column(name = "triggers_energized", nullable = false)
    private Boolean triggersEnergized = false;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "LOCKED";

    @Column(name = "verified_by")
    private Long verifiedBy;

    @Column(name = "executed_at")
    private OffsetDateTime executedAt;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getTestCode() { return testCode; }
    public void setTestCode(String testCode) { this.testCode = testCode; }

    public Long getZoneId() { return zoneId; }
    public void setZoneId(Long zoneId) { this.zoneId = zoneId; }

    public String getTestName() { return testName; }
    public void setTestName(String testName) { this.testName = testName; }

    public Long getPrerequisiteTestId() { return prerequisiteTestId; }
    public void setPrerequisiteTestId(Long prerequisiteTestId) { this.prerequisiteTestId = prerequisiteTestId; }

    public Boolean getTriggersEnergized() { return triggersEnergized; }
    public void setTriggersEnergized(Boolean triggersEnergized) { this.triggersEnergized = triggersEnergized; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Long getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(Long verifiedBy) { this.verifiedBy = verifiedBy; }

    public OffsetDateTime getExecutedAt() { return executedAt; }
    public void setExecutedAt(OffsetDateTime executedAt) { this.executedAt = executedAt; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}
