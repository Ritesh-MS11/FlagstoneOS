package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotNull;

public record UpdateTcChecklistItemRequest(
        @NotNull(message = "verified flag is required")
        Boolean verified,
        String remarks
) {}
