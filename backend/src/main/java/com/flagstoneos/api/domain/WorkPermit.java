package com.flagstoneos.api.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "work_permits")
public class WorkPermit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "permit_code", nullable = false, unique = true, length = 40)
    private String permitCode;

    @Column(name = "zone_id", nullable = false)
    private Long zoneId;

    @Column(name = "contractor_org", nullable = false, length = 120)
    private String contractorOrg;

    @Column(name = "work_summary", nullable = false, columnDefinition = "TEXT")
    private String workSummary;

    @Column(name = "window_start", nullable = false)
    private OffsetDateTime windowStart;

    @Column(name = "window_end", nullable = false)
    private OffsetDateTime windowEnd;

    @Column(name = "requires_power_isolation", nullable = false)
    private Boolean requiresPowerIsolation = false;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "REQUESTED";

    @Column(name = "conflict_reason", columnDefinition = "TEXT")
    private String conflictReason;

    @Column(name = "requested_by")
    private Long requestedBy;

    @Column(name = "approved_by")
    private Long approvedBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "access_mode", nullable = false, length = 30)
    private String accessMode = "CONTROL_ROOM_LOG";

    @Column(name = "external_permit_ref", length = 80)
    private String externalPermitRef;

    @Column(name = "work_category", nullable = false, length = 40)
    private String workCategory = "GENERAL_ACCESS";

    @Column(name = "crew_lead_name", length = 120)
    private String crewLeadName;

    @Column(name = "safety_training_id", length = 60)
    private String safetyTrainingId;

    @Column(name = "crew_count", nullable = false)
    private Integer crewCount = 1;

    @Column(name = "activated_at")
    private OffsetDateTime activatedAt;

    @Column(name = "closed_at")
    private OffsetDateTime closedAt;

    @Column(name = "revoked_at")
    private OffsetDateTime revokedAt;

    @Column(name = "revoked_by")
    private Long revokedBy;

    @Column(name = "revoke_reason", columnDefinition = "TEXT")
    private String revokeReason;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPermitCode() { return permitCode; }
    public void setPermitCode(String permitCode) { this.permitCode = permitCode; }

    public Long getZoneId() { return zoneId; }
    public void setZoneId(Long zoneId) { this.zoneId = zoneId; }

    public String getContractorOrg() { return contractorOrg; }
    public void setContractorOrg(String contractorOrg) { this.contractorOrg = contractorOrg; }

    public String getWorkSummary() { return workSummary; }
    public void setWorkSummary(String workSummary) { this.workSummary = workSummary; }

    public OffsetDateTime getWindowStart() { return windowStart; }
    public void setWindowStart(OffsetDateTime windowStart) { this.windowStart = windowStart; }

    public OffsetDateTime getWindowEnd() { return windowEnd; }
    public void setWindowEnd(OffsetDateTime windowEnd) { this.windowEnd = windowEnd; }

    public Boolean getRequiresPowerIsolation() { return requiresPowerIsolation; }
    public void setRequiresPowerIsolation(Boolean requiresPowerIsolation) { this.requiresPowerIsolation = requiresPowerIsolation; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getConflictReason() { return conflictReason; }
    public void setConflictReason(String conflictReason) { this.conflictReason = conflictReason; }

    public Long getRequestedBy() { return requestedBy; }
    public void setRequestedBy(Long requestedBy) { this.requestedBy = requestedBy; }

    public Long getApprovedBy() { return approvedBy; }
    public void setApprovedBy(Long approvedBy) { this.approvedBy = approvedBy; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }

    public String getAccessMode() { return accessMode; }
    public void setAccessMode(String accessMode) { this.accessMode = accessMode; }

    public String getExternalPermitRef() { return externalPermitRef; }
    public void setExternalPermitRef(String externalPermitRef) { this.externalPermitRef = externalPermitRef; }

    public String getWorkCategory() { return workCategory; }
    public void setWorkCategory(String workCategory) { this.workCategory = workCategory; }

    public String getCrewLeadName() { return crewLeadName; }
    public void setCrewLeadName(String crewLeadName) { this.crewLeadName = crewLeadName; }

    public String getSafetyTrainingId() { return safetyTrainingId; }
    public void setSafetyTrainingId(String safetyTrainingId) { this.safetyTrainingId = safetyTrainingId; }

    public Integer getCrewCount() { return crewCount; }
    public void setCrewCount(Integer crewCount) { this.crewCount = crewCount; }

    public OffsetDateTime getActivatedAt() { return activatedAt; }
    public void setActivatedAt(OffsetDateTime activatedAt) { this.activatedAt = activatedAt; }

    public OffsetDateTime getClosedAt() { return closedAt; }
    public void setClosedAt(OffsetDateTime closedAt) { this.closedAt = closedAt; }

    public OffsetDateTime getRevokedAt() { return revokedAt; }
    public void setRevokedAt(OffsetDateTime revokedAt) { this.revokedAt = revokedAt; }

    public Long getRevokedBy() { return revokedBy; }
    public void setRevokedBy(Long revokedBy) { this.revokedBy = revokedBy; }

    public String getRevokeReason() { return revokeReason; }
    public void setRevokeReason(String revokeReason) { this.revokeReason = revokeReason; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}
