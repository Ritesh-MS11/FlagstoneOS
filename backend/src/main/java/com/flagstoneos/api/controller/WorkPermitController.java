package com.flagstoneos.api.controller;

import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.service.WorkPermitService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/permits")
public class WorkPermitController {

    private final WorkPermitService permitService;

    public WorkPermitController(WorkPermitService permitService) {
        this.permitService = permitService;
    }

    @GetMapping
    public List<WorkPermitDetailDto> getAllPermits() {
        return permitService.getAllPermitDetails();
    }

    @PostMapping
    public WorkPermitDetailDto requestPermit(
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CreatePermitRequest request
    ) {
        return permitService.requestPermit(request, actorUserId);
    }

    @PatchMapping("/{id}/checklist/{itemId}")
    public WorkPermitDetailDto updateChecklistItem(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody UpdatePtwChecklistRequest request
    ) {
        return permitService.updateChecklistItem(id, itemId, request, actorUserId);
    }

    @PostMapping("/{id}/approve")
    public WorkPermitDetailDto approvePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return permitService.approvePermit(id, actorUserId);
    }

    @PostMapping("/{id}/override")
    public WorkPermitDetailDto overridePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody PermitOverrideRequest request
    ) {
        return permitService.overridePermit(id, request, actorUserId);
    }

    @PostMapping("/{id}/activate")
    public WorkPermitDetailDto activatePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return permitService.activatePermit(id, actorUserId);
    }

    @PostMapping("/{id}/close")
    public WorkPermitDetailDto closePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return permitService.closePermit(id, actorUserId);
    }

    @PostMapping("/{id}/emergency-revoke")
    public WorkPermitDetailDto emergencyRevoke(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody EmergencyRevokeRequest request
    ) {
        return permitService.emergencyRevoke(id, request, actorUserId);
    }
}
