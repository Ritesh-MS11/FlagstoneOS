package com.flagstoneos.api.dto;

import com.flagstoneos.api.domain.HandoverReadinessItem;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;

public record HandoverDetailDto(
        Long id,
        Long zoneId,
        String zoneCode,
        String zoneName,
        String levelName,
        String roomNo,
        String gridNo,
        String zoneHandoverStatus,
        String zoneHazardState,
        String fromDiscipline,
        String toDiscipline,
        LocalDate plannedAccessDate,
        LocalDate actualHandoverDate,
        Integer delayDays,
        Integer liveDelayDays,
        String delayAttributedTo,
        String status,
        String blockReason,
        String rejectionReason,
        String rectificationNotes,
        String proofNotes,
        Long requestedBy,
        Long approvedBy,
        Long rejectedBy,
        OffsetDateTime createdAt,
        List<HandoverReadinessItem> readinessItems
) {}
