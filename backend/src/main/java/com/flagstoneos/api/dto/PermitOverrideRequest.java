package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record PermitOverrideRequest(
        @NotBlank(message = "justification is mandatory to override a permit conflict")
        String justification
) {
}
