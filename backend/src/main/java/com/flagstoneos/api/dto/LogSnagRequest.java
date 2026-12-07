package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record LogSnagRequest(
        @NotBlank(message = "description is required")
        String description,
        @NotBlank(message = "severity is required (MINOR, MAJOR, CRITICAL)")
        String severity
) {
}
