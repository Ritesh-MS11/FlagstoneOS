package com.flagstoneos.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDate;
import java.time.LocalTime;

public record CreateMeetingRequest(
        @NotBlank(message = "meetingCode is required")
        String meetingCode,
        @NotBlank(message = "title is required")
        String title,
        @NotNull(message = "meetingDate is required")
        LocalDate meetingDate,
        String meetingType,
        LocalTime startTime,
        LocalTime endTime,
        String scopeName
) {}
