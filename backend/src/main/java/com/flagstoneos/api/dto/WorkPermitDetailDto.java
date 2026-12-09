package com.flagstoneos.api.dto;

import com.flagstoneos.api.domain.PtwChecklistItem;
import java.time.OffsetDateTime;
import java.util.List;

public record WorkPermitDetailDto(
        Long id,
        String permitCode,
        Long zoneId,
        String zoneCode,
        String zoneName,
        String levelName,
        String roomNo,
        String zoneHazardState,
        String accessMode,
        String externalPermitRef,
        String workCategory,
        String contractorOrg,
        String crewLeadName,
        String safetyTrainingId,
        Integer crewCount,
        String workSummary,
        OffsetDateTime windowStart,
        OffsetDateTime windowEnd,
        Boolean requiresPowerIsolation,
        String status,
        String conflictReason,
        OffsetDateTime activatedAt,
        OffsetDateTime closedAt,
        OffsetDateTime revokedAt,
        Long revokedBy,
        String revokeReason,
        Long requestedBy,
        Long approvedBy,
        OffsetDateTime createdAt,
        List<PtwChecklistItem> checklistItems
) {}
