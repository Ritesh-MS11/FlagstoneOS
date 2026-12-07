package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record ImportActionsRequest(
        @NotEmpty(message = "actionItemIds must not be empty")
        List<Long> actionItemIds
) {
}
