package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.OffsetDateTime;

public record CreatePermitRequest(
        @NotNull(message = "zoneId is required")
        Long zoneId,
        @NotBlank(message = "contractorOrg is required")
        String contractorOrg,
        @NotBlank(message = "workSummary is required")
        String workSummary,
        @NotNull(message = "windowStart is required")
        OffsetDateTime windowStart,
        @NotNull(message = "windowEnd is required")
        OffsetDateTime windowEnd,
        boolean requiresPowerIsolation
) {
}
