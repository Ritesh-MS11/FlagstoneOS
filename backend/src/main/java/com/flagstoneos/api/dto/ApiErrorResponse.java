package com.flagstoneos.api.dto;

import java.time.OffsetDateTime;

public record ApiErrorResponse(
        int status,
        String error,
        String message,
        OffsetDateTime timestamp
) {
}
