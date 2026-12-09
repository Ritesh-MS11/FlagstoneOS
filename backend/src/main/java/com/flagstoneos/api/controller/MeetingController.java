package com.flagstoneos.api.controller;

import com.flagstoneos.api.domain.ActionItem;
import com.flagstoneos.api.domain.Meeting;
import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.repository.MeetingRepository;
import com.flagstoneos.api.service.ActionItemService;
import com.flagstoneos.api.service.MeetingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/meetings")
public class MeetingController {

    private final MeetingRepository meetingRepository;
    private final MeetingService meetingService;
    private final ActionItemService actionItemService;

    public MeetingController(
            MeetingRepository meetingRepository,
            MeetingService meetingService,
            ActionItemService actionItemService
    ) {
        this.meetingRepository = meetingRepository;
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
    public List<ActionItemDetailDto> getMeetingActions(@PathVariable Long id) {
        return actionItemService.getMeetingActionDetails(id);
    }

    @GetMapping("/{id}/actions/carryable")
    public List<ActionItemDetailDto> getCarryableActions(@PathVariable Long id) {
        return actionItemService.getCarryableOpenActions(id);
    }

    @PostMapping("/{id}/actions")
    public ActionItemDetailDto createActionItem(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CreateActionItemRequest request
    ) {
        return actionItemService.createActionItemDetail(id, request, actorUserId);
    }

    @PostMapping("/{id}/actions/bulk-import")
    public List<ActionItemDetailDto> bulkImportActions(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody BulkImportActionsRequest request
    ) {
        return actionItemService.bulkImportActionItems(id, request, actorUserId);
    }

    @PostMapping("/{id}/import-actions")
    public List<ActionItemDetailDto> importActions(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody ImportActionsRequest request
    ) {
        List<ActionItem> imported = meetingService.importActions(id, request, actorUserId);
        return actionItemService.toDetailDtos(imported);
    }

    @GetMapping("/{id}/export/csv")
    public ResponseEntity<String> exportMeetingCsv(@PathVariable Long id) {
        Meeting meeting = meetingService.loadAndSyncMeeting(id);
        List<ActionItemDetailDto> actions = actionItemService.getMeetingActionDetails(id);
        String csv = meetingService.buildOfficialCsv(meeting, actions);
        String filename = meeting.getMeetingCode().replaceAll("[^A-Za-z0-9_-]", "_") + "_MoM.csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csv);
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
