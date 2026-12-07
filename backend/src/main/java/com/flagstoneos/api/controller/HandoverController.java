package com.flagstoneos.api.controller;

import com.flagstoneos.api.domain.ZoneHandover;
import com.flagstoneos.api.dto.HandoverActionRequest;
import com.flagstoneos.api.dto.HandoverOverrideRequest;
import com.flagstoneos.api.repository.ZoneHandoverRepository;
import com.flagstoneos.api.service.HandoverService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/handovers")
public class HandoverController {

    private final ZoneHandoverRepository handoverRepository;
    private final HandoverService handoverService;

    public HandoverController(ZoneHandoverRepository handoverRepository, HandoverService handoverService) {
        this.handoverRepository = handoverRepository;
        this.handoverService = handoverService;
    }

    @GetMapping
    public List<ZoneHandover> getAllHandovers() {
        return handoverRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
    }

    @PostMapping("/{id}/approve")
    public ZoneHandover approveHandover(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @RequestBody(required = false) HandoverActionRequest request
    ) {
        String proofNotes = request != null ? request.proofNotes() : null;
        return handoverService.approveHandover(id, actorUserId, proofNotes);
    }

    @PostMapping("/{id}/override")
    public ZoneHandover overrideHandover(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody HandoverOverrideRequest request
    ) {
        return handoverService.overrideHandover(id, actorUserId, request);
    }
}
