package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record RectifySnagRequest(
        @NotBlank(message = "rectificationNotes is required")
        String rectificationNotes
) {}
