package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record CreateTestPackRequest(
        @NotBlank(message = "testCode is required")
        String testCode,
        @NotNull(message = "zoneId is required")
        Long zoneId,
        @NotBlank(message = "testName is required")
        String testName,
        String discipline,
        Integer sequenceOrder,
        Long prerequisiteTestId,
        boolean triggersEnergized,
        String witnessName,
        String witnessOrg,
        List<String> checklistSteps
) {}
