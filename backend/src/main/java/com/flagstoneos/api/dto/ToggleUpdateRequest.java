package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotNull;

public record ToggleUpdateRequest(
        @NotNull(message = "enabled flag is required")
        Boolean enabled
) {
}
