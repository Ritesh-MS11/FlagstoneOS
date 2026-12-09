package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record ResubmitHandoverRequest(
        @NotBlank(message = "Rectification notes are required to resubmit")
        String rectificationNotes
) {}
