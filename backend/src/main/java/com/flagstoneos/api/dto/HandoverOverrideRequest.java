package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record HandoverOverrideRequest(
        @NotBlank(message = "Justification is mandatory for manual overrides")
        String justification,
        boolean waiveDelay
) {
}
