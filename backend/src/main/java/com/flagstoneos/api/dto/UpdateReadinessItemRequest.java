package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotNull;

public record UpdateReadinessItemRequest(
        @NotNull(message = "completed flag is required")
        Boolean completed,
        String remarks
) {}
