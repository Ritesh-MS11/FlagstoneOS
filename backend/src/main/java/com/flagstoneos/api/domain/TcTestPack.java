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

    @Column(name = "discipline", nullable = false, length = 40)
    private String discipline = "SYSTEMS";

    @Column(name = "sequence_order", nullable = false)
    private Integer sequenceOrder = 1;

    @Column(name = "witness_name", length = 120)
    private String witnessName;

    @Column(name = "witness_org", length = 120)
    private String witnessOrg;

    @Column(name = "test_notes", columnDefinition = "TEXT")
    private String testNotes;

    @Column(name = "retest_count", nullable = false)
    private Integer retestCount = 0;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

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

    public String getDiscipline() { return discipline; }
    public void setDiscipline(String discipline) { this.discipline = discipline; }

    public Integer getSequenceOrder() { return sequenceOrder; }
    public void setSequenceOrder(Integer sequenceOrder) { this.sequenceOrder = sequenceOrder; }

    public String getWitnessName() { return witnessName; }
    public void setWitnessName(String witnessName) { this.witnessName = witnessName; }

    public String getWitnessOrg() { return witnessOrg; }
    public void setWitnessOrg(String witnessOrg) { this.witnessOrg = witnessOrg; }

    public String getTestNotes() { return testNotes; }
    public void setTestNotes(String testNotes) { this.testNotes = testNotes; }

    public Integer getRetestCount() { return retestCount; }
    public void setRetestCount(Integer retestCount) { this.retestCount = retestCount; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}
