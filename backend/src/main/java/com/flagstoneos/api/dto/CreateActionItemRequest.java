package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

public record CreateActionItemRequest(
        Long zoneId,
        String agendaRef,
        String discipline,
        String locationRef,
        @NotBlank(message = "title is required")
        @Size(max = 255, message = "title must be at most 255 characters")
        String title,
        @Size(max = 2000, message = "description must be at most 2000 characters")
        String description,
        String responsibleOrg,
        Long ownerUserId,
        String actionOwnerName,
        LocalDate raisedDate,
        @NotNull(message = "dueDate is required")
        LocalDate dueDate,
        String priority,
        Boolean isGateBlocker
) {
    public CreateActionItemRequest(
            Long zoneId,
            String title,
            String description,
            Long ownerUserId,
            LocalDate dueDate,
            Boolean isGateBlocker
    ) {
        this(zoneId, "1.1", "GENERAL", null, title, description,
                "PMC Supervision", ownerUserId, null, LocalDate.now(), dueDate, "HIGH", isGateBlocker);
    }
}
