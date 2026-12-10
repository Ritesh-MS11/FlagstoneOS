package com.flagstoneos.api.controller;

import com.flagstoneos.api.domain.TcSnag;
import com.flagstoneos.api.dto.*;
import com.flagstoneos.api.repository.TcSnagRepository;
import com.flagstoneos.api.service.CommissioningService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tc/tests")
public class CommissioningController {

    private final TcSnagRepository snagRepository;
    private final CommissioningService commissioningService;

    public CommissioningController(
            TcSnagRepository snagRepository,
            CommissioningService commissioningService
    ) {
        this.snagRepository = snagRepository;
        this.commissioningService = commissioningService;
    }

    @GetMapping
    public List<TestPackDetailDto> getAllTests() {
        return commissioningService.getAllTestDetails();
    }

    @PostMapping
    public TestPackDetailDto createTestPack(
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CreateTestPackRequest request
    ) {
        return commissioningService.createTestPack(request, actorUserId);
    }

    @PatchMapping("/{id}/checklist/{itemId}")
    public TestPackDetailDto updateChecklistItem(
            @PathVariable Long id,
            @PathVariable Long itemId,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody UpdateTcChecklistItemRequest request
    ) {
        return commissioningService.updateChecklistItem(id, itemId, request, actorUserId);
    }

    @PostMapping("/{id}/start")
    public TestPackDetailDto startTest(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return commissioningService.startTest(id, actorUserId);
    }

    @PostMapping("/{id}/complete")
    public TestPackDetailDto completeTest(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CompleteTestRequest request
    ) {
        return commissioningService.completeTest(id, request, actorUserId);
    }

    @PostMapping("/{id}/retest")
    public TestPackDetailDto retestPack(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return commissioningService.retestPack(id, actorUserId);
    }

    @GetMapping("/{id}/snags")
    public List<TcSnag> getTestSnags(@PathVariable Long id) {
        return snagRepository.findByTestPackIdOrderByIdAsc(id);
    }

    @PostMapping("/{id}/snags")
    public TcSnag logSnag(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody LogSnagRequest request
    ) {
        return commissioningService.logSnag(id, request, actorUserId);
    }

    @PatchMapping("/{id}/snags/{snagId}/rectify")
    public TcSnag rectifySnag(
            @PathVariable Long id,
            @PathVariable Long snagId,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody RectifySnagRequest request
    ) {
        return commissioningService.rectifySnag(id, snagId, request, actorUserId);
    }

    @PatchMapping("/{id}/snags/{snagId}/close")
    public TcSnag closeSnag(
            @PathVariable Long id,
            @PathVariable Long snagId,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return commissioningService.closeSnag(id, snagId, actorUserId);
    }

    @PostMapping("/zones/{zoneId}/de-energize")
    public com.flagstoneos.api.domain.Zone deEnergizeZone(
            @PathVariable Long zoneId,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return commissioningService.deEnergizeZone(zoneId, actorUserId);
    }
}
