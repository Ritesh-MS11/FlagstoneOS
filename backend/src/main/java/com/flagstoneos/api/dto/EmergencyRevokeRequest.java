package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;

public record EmergencyRevokeRequest(
        @NotBlank(message = "reason is mandatory for an emergency permit revoke")
        String reason
) {}
