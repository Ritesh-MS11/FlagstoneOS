package com.flagstoneos.api.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

@Entity
@Table(name = "meetings")
public class Meeting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "meeting_code", nullable = false, unique = true, length = 40)
    private String meetingCode;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "meeting_date", nullable = false)
    private LocalDate meetingDate;

    @Column(name = "status", nullable = false, length = 30)
    private String status = "DRAFT";

    @Column(name = "grace_expires_at")
    private OffsetDateTime graceExpiresAt;

    @Column(name = "locked_at")
    private OffsetDateTime lockedAt;

    @Column(name = "locked_by")
    private Long lockedBy;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "meeting_type", nullable = false, length = 40)
    private String meetingType = "WEEKLY_PROGRESS";

    @Column(name = "scope_name", length = 160)
    private String scopeName;

    @Column(name = "location", nullable = false, length = 120)
    private String location = "Site Control Room";

    @Column(name = "chairperson", nullable = false, length = 120)
    private String chairperson = "Project Lead";

    @Column(name = "attendees_summary", columnDefinition = "TEXT")
    private String attendeesSummary;

    @Column(name = "start_time", nullable = false)
    private LocalTime startTime = LocalTime.of(9, 0);

    @Column(name = "end_time", nullable = false)
    private LocalTime endTime = LocalTime.of(10, 0);

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getMeetingCode() { return meetingCode; }
    public void setMeetingCode(String meetingCode) { this.meetingCode = meetingCode; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public LocalDate getMeetingDate() { return meetingDate; }
    public void setMeetingDate(LocalDate meetingDate) { this.meetingDate = meetingDate; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public OffsetDateTime getGraceExpiresAt() { return graceExpiresAt; }
    public void setGraceExpiresAt(OffsetDateTime graceExpiresAt) { this.graceExpiresAt = graceExpiresAt; }

    public OffsetDateTime getLockedAt() { return lockedAt; }
    public void setLockedAt(OffsetDateTime lockedAt) { this.lockedAt = lockedAt; }

    public Long getLockedBy() { return lockedBy; }
    public void setLockedBy(Long lockedBy) { this.lockedBy = lockedBy; }

    public Long getCreatedBy() { return createdBy; }
    public void setCreatedBy(Long createdBy) { this.createdBy = createdBy; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }

    public String getMeetingType() { return meetingType; }
    public void setMeetingType(String meetingType) { this.meetingType = meetingType; }

    public String getScopeName() { return scopeName; }
    public void setScopeName(String scopeName) { this.scopeName = scopeName; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getChairperson() { return chairperson; }
    public void setChairperson(String chairperson) { this.chairperson = chairperson; }

    public String getAttendeesSummary() { return attendeesSummary; }
    public void setAttendeesSummary(String attendeesSummary) { this.attendeesSummary = attendeesSummary; }

    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) { this.startTime = startTime; }

    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) { this.endTime = endTime; }
}
