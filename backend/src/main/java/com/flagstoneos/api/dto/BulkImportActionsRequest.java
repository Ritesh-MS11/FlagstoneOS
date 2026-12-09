package com.flagstoneos.api.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import java.util.List;

public record BulkImportActionsRequest(
        @NotEmpty(message = "rows must not be empty")
        @Valid
        List<CreateActionItemRequest> rows
) {}
