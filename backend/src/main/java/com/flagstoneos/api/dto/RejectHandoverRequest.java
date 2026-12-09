package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record RejectHandoverRequest(
        @NotBlank(message = "Rejection reason is mandatory")
        String rejectionReason
) {}
