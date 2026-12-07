package com.flagstoneos.api.controller;

import com.flagstoneos.api.domain.WorkPermit;
import com.flagstoneos.api.dto.CreatePermitRequest;
import com.flagstoneos.api.dto.PermitOverrideRequest;
import com.flagstoneos.api.repository.WorkPermitRepository;
import com.flagstoneos.api.service.WorkPermitService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/permits")
public class WorkPermitController {

    private final WorkPermitRepository permitRepository;
    private final WorkPermitService permitService;

    public WorkPermitController(WorkPermitRepository permitRepository, WorkPermitService permitService) {
        this.permitRepository = permitRepository;
        this.permitService = permitService;
    }

    @GetMapping
    public List<WorkPermit> getAllPermits() {
        return permitRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
    }

    @PostMapping
    public WorkPermit requestPermit(
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CreatePermitRequest request
    ) {
        return permitService.requestPermit(request, actorUserId);
    }

    @PostMapping("/{id}/approve")
    public WorkPermit approvePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return permitService.approvePermit(id, actorUserId);
    }

    @PostMapping("/{id}/override")
    public WorkPermit overridePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody PermitOverrideRequest request
    ) {
        return permitService.overridePermit(id, request, actorUserId);
    }

    @PostMapping("/{id}/activate")
    public WorkPermit activatePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return permitService.activatePermit(id, actorUserId);
    }

    @PostMapping("/{id}/close")
    public WorkPermit closePermit(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return permitService.closePermit(id, actorUserId);
    }
}
