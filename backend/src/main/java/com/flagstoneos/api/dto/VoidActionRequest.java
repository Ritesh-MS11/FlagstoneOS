package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record VoidActionRequest(
        @NotBlank(message = "justification is mandatory to void an action item")
        String justification
) {
}
