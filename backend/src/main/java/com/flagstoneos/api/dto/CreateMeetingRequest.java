package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;

public record CreateMeetingRequest(
        @NotBlank(message = "meetingCode is required")
        String meetingCode,
        @NotBlank(message = "title is required")
        String title,
        @NotNull(message = "meetingDate is required")
        LocalDate meetingDate,
        String meetingType,
        String location,
        String chairperson,
        String attendeesSummary
) {}
