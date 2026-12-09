package com.flagstoneos.api.dto;

import java.time.LocalDate;

public record UpdateActionItemRequest(
        String agendaRef,
        String discipline,
        Long zoneId,
        String locationRef,
        String title,
        String description,
        String responsibleOrg,
        String actionOwnerName,
        LocalDate dueDate,
        String priority,
        String status,
        String proofNotes
) {}
