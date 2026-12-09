package com.flagstoneos.api.controller;

import com.flagstoneos.api.dto.ActionItemDetailDto;
import com.flagstoneos.api.dto.CloseActionRequest;
import com.flagstoneos.api.dto.UpdateActionItemRequest;
import com.flagstoneos.api.dto.VoidActionRequest;
import com.flagstoneos.api.service.ActionItemService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/actions")
public class ActionItemController {

    private final ActionItemService actionItemService;

    public ActionItemController(ActionItemService actionItemService) {
        this.actionItemService = actionItemService;
    }

    @PatchMapping("/{id}")
    public ActionItemDetailDto updateActionItem(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody UpdateActionItemRequest request
    ) {
        return actionItemService.updateActionItem(id, request, actorUserId);
    }

    @PatchMapping("/{id}/close")
    public ActionItemDetailDto closeActionItem(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @RequestBody(required = false) CloseActionRequest request
    ) {
        return actionItemService.closeActionItem(id, request, actorUserId);
    }

    @PatchMapping("/{id}/void")
    public ActionItemDetailDto voidActionItem(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody VoidActionRequest request
    ) {
        return actionItemService.voidActionItem(id, request, actorUserId);
    }
}
