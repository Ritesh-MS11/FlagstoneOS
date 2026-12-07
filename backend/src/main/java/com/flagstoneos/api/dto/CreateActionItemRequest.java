package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record CreateActionItemRequest(
        Long zoneId,
        @NotBlank(message = "title is required")
        String title,
        String description,
        Long ownerUserId,
        @NotNull(message = "dueDate is required")
        LocalDate dueDate,
        boolean isGateBlocker
) {
}
