package com.flagstoneos.api.dto;

import java.time.LocalDate;
import java.time.OffsetDateTime;

public record ActionItemDetailDto(
        Long id,
        String persistentCode,
        Long originMeetingId,
        String originMeetingCode,
        Long currentMeetingId,
        Long zoneId,
        String zoneCode,
        String zoneName,
        String agendaRef,
        String discipline,
        String locationRef,
        String title,
        String description,
        String responsibleOrg,
        Long ownerUserId,
        String actionOwnerName,
        LocalDate raisedDate,
        LocalDate dueDate,
        String priority,
        Integer carryCount,
        boolean isOverdue,
        boolean isChronicAging,
        String status,
        String proofNotes,
        Long verifiedBy,
        OffsetDateTime createdAt,
        OffsetDateTime updatedAt
) {}
