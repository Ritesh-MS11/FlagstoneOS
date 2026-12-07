package com.flagstoneos.api.domain;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@Table(name = "zones")
public class Zone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "zone_code", nullable = false, unique = true, length = 40)
    private String zoneCode;

    @Column(name = "zone_name", nullable = false, length = 160)
    private String zoneName;

    @Column(name = "corridor_section", nullable = false, length = 100)
    private String corridorSection;

    @Column(name = "current_custody_discipline", nullable = false, length = 30)
    private String currentCustodyDiscipline = "CIVIL";

    @Column(name = "handover_status", nullable = false, length = 30)
    private String handoverStatus = "IN_PROGRESS";

    @Column(name = "hazard_state", nullable = false, length = 30)
    private String hazardState = "SAFE";

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @PreUpdate
    public void onUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getZoneCode() { return zoneCode; }
    public void setZoneCode(String zoneCode) { this.zoneCode = zoneCode; }

    public String getZoneName() { return zoneName; }
    public void setZoneName(String zoneName) { this.zoneName = zoneName; }

    public String getCorridorSection() { return corridorSection; }
    public void setCorridorSection(String corridorSection) { this.corridorSection = corridorSection; }

    public String getCurrentCustodyDiscipline() { return currentCustodyDiscipline; }
    public void setCurrentCustodyDiscipline(String currentCustodyDiscipline) { this.currentCustodyDiscipline = currentCustodyDiscipline; }

    public String getHandoverStatus() { return handoverStatus; }
    public void setHandoverStatus(String handoverStatus) { this.handoverStatus = handoverStatus; }

    public String getHazardState() { return hazardState; }
    public void setHazardState(String hazardState) { this.hazardState = hazardState; }

    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}
