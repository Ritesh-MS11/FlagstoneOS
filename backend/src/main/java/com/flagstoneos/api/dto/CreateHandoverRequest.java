package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.util.List;

public record CreateHandoverRequest(
        @NotNull(message = "zoneId is required")
        Long zoneId,
        @NotBlank(message = "fromDiscipline is required")
        String fromDiscipline,
        @NotBlank(message = "toDiscipline is required")
        String toDiscipline,
        @NotNull(message = "plannedAccessDate is required")
        LocalDate plannedAccessDate,
        String proofNotes,
        List<String> readinessChecklistLabels
) {}
