package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record CompleteTestRequest(
        @NotBlank(message = "result is required (PASSED or FAILED)")
        String result,
        String notes
) {
}
