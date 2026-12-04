package com.flagstoneos.api.domain;

import jakarta.persistence.*;

@Entity
@Table(name = "action_items")
public class ActionItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "persistent_code", nullable = false, unique = true, length = 40)
    private String persistentCode;

    @Column(name = "zone_id")
    private Long zoneId;

    @Column(name = "title", nullable = false, length = 255)
    private String title;

    @Column(name = "is_gate_blocker", nullable = false)
    private Boolean isGateBlocker = false;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "OPEN";

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getPersistentCode() { return persistentCode; }
    public void setPersistentCode(String persistentCode) { this.persistentCode = persistentCode; }

    public Long getZoneId() { return zoneId; }
    public void setZoneId(Long zoneId) { this.zoneId = zoneId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public Boolean getIsGateBlocker() { return isGateBlocker; }
    public void setIsGateBlocker(Boolean isGateBlocker) { this.isGateBlocker = isGateBlocker; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
