package com.flagstoneos.api.controller;

import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.service.HandoverService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/handovers")
public class HandoverController {

    private final HandoverService handoverService;

    public HandoverController(HandoverService handoverService) {
        this.handoverService = handoverService;
    }

    @GetMapping
    public List<HandoverDetailDto> getAllHandovers() {
        return handoverService.getAllHandoverDetails();
    }

    @PostMapping
    public HandoverDetailDto createHandover(
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CreateHandoverRequest request
    ) {
        return handoverService.createHandover(request, actorUserId);
    }

    @PatchMapping("/{id}/checklist/{itemId}")
    public HandoverDetailDto updateReadinessItem(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody UpdateReadinessItemRequest request
    ) {
        return handoverService.updateReadinessItem(id, itemId, request, actorUserId);
    }

    @PostMapping("/{id}/approve")
    public HandoverDetailDto approveHandover(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @RequestBody(required = false) HandoverActionRequest request
    ) {
        String proofNotes = request != null ? request.proofNotes() : null;
        return handoverService.approveHandover(id, actorUserId, proofNotes);
    }

    @PostMapping("/{id}/reject")
    public HandoverDetailDto rejectHandover(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody RejectHandoverRequest request
    ) {
        return handoverService.rejectHandover(id, actorUserId, request);
    }

    @PostMapping("/{id}/resubmit")
    public HandoverDetailDto resubmitHandover(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody ResubmitHandoverRequest request
    ) {
        return handoverService.resubmitHandover(id, actorUserId, request);
    }

    @PostMapping("/{id}/override")
    public HandoverDetailDto overrideHandover(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody HandoverOverrideRequest request
    ) {
        return handoverService.overrideHandover(id, actorUserId, request);
    }
}
