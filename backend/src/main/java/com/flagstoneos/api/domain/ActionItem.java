package com.flagstoneos.api.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(name = "action_items")
public class ActionItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persistent_code", nullable = false, unique = true, length = 40)
    private String persistentCode;

    @Column(name = "origin_meeting_id", nullable = false)
    private Long originMeetingId;

    @Column(name = "current_meeting_id", nullable = false)
    private Long currentMeetingId;

    @Column(name = "zone_id")
    private Long zoneId;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "description", columnDefinition = "TEXT")
    private String description;

    @Column(name = "owner_user_id")
    private Long ownerUserId;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "carry_count", nullable = false)
    private Integer carryCount = 0;

    @Column(name = "is_gate_blocker", nullable = false)
    private Boolean isGateBlocker = false;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "OPEN";

    @Column(name = "proof_notes", columnDefinition = "TEXT")
    private String proofNotes;

    @Column(name = "verified_by")
    private Long verifiedBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @Column(name = "agenda_ref", nullable = false, length = 40)
    private String agendaRef = "1.1";

    @Column(name = "discipline", nullable = false, length = 40)
    private String discipline = "GENERAL";

    @Column(name = "location_ref", length = 120)
    private String locationRef;

    @Column(name = "responsible_org", nullable = false, length = 120)
    private String responsibleOrg = "PMC Supervision";

    @Column(name = "action_owner_name", length = 120)
    private String actionOwnerName;

    @Column(name = "raised_date", nullable = false)
    private LocalDate raisedDate = LocalDate.now();

    @Column(name = "priority", nullable = false, length = 20)
    private String priority = "MEDIUM";

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPersistentCode() { return persistentCode; }
    public void setPersistentCode(String persistentCode) { this.persistentCode = persistentCode; }

    public Long getOriginMeetingId() { return originMeetingId; }
    public void setOriginMeetingId(Long originMeetingId) { this.originMeetingId = originMeetingId; }

    public Long getCurrentMeetingId() { return currentMeetingId; }
    public void setCurrentMeetingId(Long currentMeetingId) { this.currentMeetingId = currentMeetingId; }

    public Long getZoneId() { return zoneId; }
    public void setZoneId(Long zoneId) { this.zoneId = zoneId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public Long getOwnerUserId() { return ownerUserId; }
    public void setOwnerUserId(Long ownerUserId) { this.ownerUserId = ownerUserId; }

    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }

    public Integer getCarryCount() { return carryCount; }
    public void setCarryCount(Integer carryCount) { this.carryCount = carryCount; }

    public Boolean getIsGateBlocker() { return isGateBlocker; }
    public void setIsGateBlocker(Boolean isGateBlocker) { this.isGateBlocker = isGateBlocker; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getProofNotes() { return proofNotes; }
    public void setProofNotes(String proofNotes) { this.proofNotes = proofNotes; }

    public Long getVerifiedBy() { return verifiedBy; }
    public void setVerifiedBy(Long verifiedBy) { this.verifiedBy = verifiedBy; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }

    public String getAgendaRef() { return agendaRef; }
    public void setAgendaRef(String agendaRef) { this.agendaRef = agendaRef; }

    public String getDiscipline() { return discipline; }
    public void setDiscipline(String discipline) { this.discipline = discipline; }

    public String getLocationRef() { return locationRef; }
    public void setLocationRef(String locationRef) { this.locationRef = locationRef; }

    public String getResponsibleOrg() { return responsibleOrg; }
    public void setResponsibleOrg(String responsibleOrg) { this.responsibleOrg = responsibleOrg; }

    public String getActionOwnerName() { return actionOwnerName; }
    public void setActionOwnerName(String actionOwnerName) { this.actionOwnerName = actionOwnerName; }

    public LocalDate getRaisedDate() { return raisedDate; }
    public void setRaisedDate(LocalDate raisedDate) { this.raisedDate = raisedDate; }

    public String getPriority() { return priority; }
    public void setPriority(String priority) { this.priority = priority; }
}
