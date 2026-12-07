package com.flagstoneos.api.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "tc_snags")
public class TcSnag {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "test_pack_id", nullable = false)
    private Long testPackId;

    @Column(name = "zone_id", nullable = false)
    private Long zoneId;

    @Column(name = "description", nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(name = "severity", nullable = false, length = 20)
    private String severity = "MAJOR";

    @Column(name = "escalated_action_id")
    private Long escalatedActionId;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "OPEN";

    @Column(name = "logged_by")
    private Long loggedBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getTestPackId() { return testPackId; }
    public void setTestPackId(Long testPackId) { this.testPackId = testPackId; }

    public Long getZoneId() { return zoneId; }
    public void setZoneId(Long zoneId) { this.zoneId = zoneId; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }

    public Long getEscalatedActionId() { return escalatedActionId; }
    public void setEscalatedActionId(Long escalatedActionId) { this.escalatedActionId = escalatedActionId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public Long getLoggedBy() { return loggedBy; }
    public void setLoggedBy(Long loggedBy) { this.loggedBy = loggedBy; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}
