package com.flagstoneos.api.controller;

import com.flagstoneos.api.domain.TcSnag;
import com.flagstoneos.api.domain.TcTestPack;
import com.flagstoneos.api.dto.CompleteTestRequest;
import com.flagstoneos.api.dto.LogSnagRequest;
import com.flagstoneos.api.repository.TcSnagRepository;
import com.flagstoneos.api.repository.TcTestPackRepository;
import com.flagstoneos.api.service.CommissioningService;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/tc/tests")
public class CommissioningController {

    private final TcTestPackRepository testPackRepository;
    private final TcSnagRepository snagRepository;
    private final CommissioningService commissioningService;

    public CommissioningController(
            TcTestPackRepository testPackRepository,
            TcSnagRepository snagRepository,
            CommissioningService commissioningService
    ) {
        this.testPackRepository = testPackRepository;
        this.snagRepository = snagRepository;
        this.commissioningService = commissioningService;
    }

    @GetMapping
    public List<TcTestPack> getAllTests() {
        return testPackRepository.findAll(Sort.by(Sort.Direction.ASC, "id"));
    }

    @PostMapping("/{id}/start")
    public TcTestPack startTest(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId
    ) {
        return commissioningService.startTest(id, actorUserId);
    }

    @PostMapping("/{id}/complete")
    public TcTestPack completeTest(
            @PathVariable Long id,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody CompleteTestRequest request
    ) {
        return commissioningService.completeTest(id, request, actorUserId);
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
}
