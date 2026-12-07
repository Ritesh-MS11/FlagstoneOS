package com.flagstoneos.api.controller;

import com.flagstoneos.api.domain.ActionItem;
import com.flagstoneos.api.domain.Meeting;
import com.flagstoneos.api.dto.CreateActionItemRequest;
import com.flagstoneos.api.dto.CreateMeetingRequest;
import com.flagstoneos.api.dto.ImportActionsRequest;
import com.flagstoneos.api.repository.ActionItemRepository;
import com.flagstoneos.api.repository.MeetingRepository;
import com.flagstoneos.api.service.ActionItemService;
import com.flagstoneos.api.service.MeetingService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingRepository meetingRepository;
    private final ActionItemRepository actionItemRepository;
    private final MeetingService meetingService;
    private final ActionItemService actionItemService;

    public MeetingController(
            MeetingRepository meetingRepository,
            ActionItemRepository actionItemRepository,
            MeetingService meetingService,
            ActionItemService actionItemService
    ) {
        this.meetingRepository = meetingRepository;
        this.actionItemRepository = actionItemRepository;
        this.meetingService = meetingService;
        this.actionItemService = actionItemService;
    }

    @GetMapping
    public List<Meeting> getAllMeetings() {
        return meetingRepository.findAllByOrderByMeetingDateDescIdDesc();
    }

    @PostMapping
    public Meeting createMeeting(
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CreateMeetingRequest request
    ) {
        return meetingService.createMeeting(request, actorUserId);
    }

    @GetMapping("/{id}/actions")
    public List<ActionItem> getMeetingActions(@PathVariable Long id) {
        meetingService.loadAndSyncMeeting(id);
        return actionItemRepository.findByCurrentMeetingIdOrderByIdAsc(id);
    }

    @PostMapping("/{id}/actions")
    public ActionItem createActionItem(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CreateActionItemRequest request
    ) {
        return actionItemService.createActionItem(id, request, actorUserId);
    }

    @PostMapping("/{id}/import-actions")
    public List<ActionItem> importActions(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody ImportActionsRequest request
    ) {
        return meetingService.importActions(id, request, actorUserId);
    }

    @PostMapping("/{id}/lock")
    public Meeting lockMeeting(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return meetingService.lockMeeting(id, actorUserId);
    }

    @PostMapping("/{id}/abort-lock")
    public Meeting abortLock(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return meetingService.abortLock(id, actorUserId);
    }

    @PostMapping("/{id}/finalize-lock")
    public Meeting finalizeLock(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return meetingService.finalizeLock(id, actorUserId);
    }
}
