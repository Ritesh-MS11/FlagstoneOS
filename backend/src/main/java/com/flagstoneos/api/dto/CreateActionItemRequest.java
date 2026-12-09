package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record CreateActionItemRequest(
        Long zoneId,
        String agendaRef,
        String discipline,
        String locationRef,
        @NotBlank(message = "title is required")
        String title,
        String description,
        String responsibleOrg,
        Long ownerUserId,
        String actionOwnerName,
        LocalDate raisedDate,
        @NotNull(message = "dueDate is required")
        LocalDate dueDate,
        String priority,
        boolean isGateBlocker
) {
    public CreateActionItemRequest(
            Long zoneId,
            String title,
            String description,
            Long ownerUserId,
            LocalDate dueDate,
            boolean isGateBlocker
    ) {
        this(zoneId, "1.1", "GENERAL", null, title, description,
                "PMC Supervision", ownerUserId, null, LocalDate.now(), dueDate, "HIGH", isGateBlocker);
    }
}
