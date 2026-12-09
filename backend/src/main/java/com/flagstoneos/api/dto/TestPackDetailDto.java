package com.flagstoneos.api.dto;

import com.flagstoneos.api.domain.TcSnag;
import com.flagstoneos.api.domain.TcVerificationItem;
import java.time.OffsetDateTime;
import java.util.List;

public record TestPackDetailDto(
        Long id,
        String testCode,
        Long zoneId,
        String zoneCode,
        String zoneName,
        String levelName,
        String roomNo,
        String zoneHazardState,
        String testName,
        String discipline,
        Integer sequenceOrder,
        Long prerequisiteTestId,
        String prerequisiteTestCode,
        String prerequisiteStatus,
        Boolean triggersEnergized,
        String status,
        String witnessName,
        String witnessOrg,
        String testNotes,
        Integer retestCount,
        Long verifiedBy,
        OffsetDateTime executedAt,
        long openSnagCount,
        List<TcVerificationItem> checklistItems,
        List<TcSnag> snags
) {}
