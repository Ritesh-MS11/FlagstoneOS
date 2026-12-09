package com.flagstoneos.api.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(name = "zone_handovers")
public class ZoneHandover {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "zone_id", nullable = false)
    private Long zoneId;

    @Column(name = "from_discipline", nullable = false, length = 30)
    private String fromDiscipline;

    @Column(name = "to_discipline", nullable = false, length = 30)
    private String toDiscipline;

    @Column(name = "target_handover_date", nullable = false)
    private LocalDate targetHandoverDate;

    @Column(name = "actual_handover_date")
    private LocalDate actualHandoverDate;

    @Column(name = "delay_days", nullable = false)
    private Integer delayDays = 0;

    @Column(name = "delay_attributed_to", length = 60)
    private String delayAttributedTo;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "IN_PROGRESS";

    @Column(name = "proof_notes", columnDefinition = "TEXT")
    private String proofNotes;

    @Column(name = "requested_by")
    private Long requestedBy;

    @Column(name = "approved_by")
    private Long approvedBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "block_reason", columnDefinition = "TEXT")
    private String blockReason;

    @Column(name = "rejection_reason", columnDefinition = "TEXT")
    private String rejectionReason;

    @Column(name = "rectification_notes", columnDefinition = "TEXT")
    private String rectificationNotes;

    @Column(name = "rejected_by")
    private Long rejectedBy;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getZoneId() { return zoneId; }
    public void setZoneId(Long zoneId) { this.zoneId = zoneId; }

    public String getFromDiscipline() { return fromDiscipline; }
    public void setFromDiscipline(String fromDiscipline) { this.fromDiscipline = fromDiscipline; }

    public String getToDiscipline() { return toDiscipline; }
    public void setToDiscipline(String toDiscipline) { this.toDiscipline = toDiscipline; }

    public LocalDate getTargetHandoverDate() { return targetHandoverDate; }
    public void setTargetHandoverDate(LocalDate targetHandoverDate) { this.targetHandoverDate = targetHandoverDate; }

    public LocalDate getActualHandoverDate() { return actualHandoverDate; }
    public void setActualHandoverDate(LocalDate actualHandoverDate) { this.actualHandoverDate = actualHandoverDate; }

    public Integer getDelayDays() { return delayDays; }
    public void setDelayDays(Integer delayDays) { this.delayDays = delayDays; }

    public String getDelayAttributedTo() { return delayAttributedTo; }
    public void setDelayAttributedTo(String delayAttributedTo) { this.delayAttributedTo = delayAttributedTo; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getProofNotes() { return proofNotes; }
    public void setProofNotes(String proofNotes) { this.proofNotes = proofNotes; }

    public Long getRequestedBy() { return requestedBy; }
    public void setRequestedBy(Long requestedBy) { this.requestedBy = requestedBy; }

    public Long getApprovedBy() { return approvedBy; }
    public void setApprovedBy(Long approvedBy) { this.approvedBy = approvedBy; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }

    public String getBlockReason() { return blockReason; }
    public void setBlockReason(String blockReason) { this.blockReason = blockReason; }

    public String getRejectionReason() { return rejectionReason; }
    public void setRejectionReason(String rejectionReason) { this.rejectionReason = rejectionReason; }

    public String getRectificationNotes() { return rectificationNotes; }
    public void setRectificationNotes(String rectificationNotes) { this.rectificationNotes = rectificationNotes; }

    public Long getRejectedBy() { return rejectedBy; }
    public void setRejectedBy(Long rejectedBy) { this.rejectedBy = rejectedBy; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}
