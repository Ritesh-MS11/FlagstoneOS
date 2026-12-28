package com.flagstoneos.api.controller;

import com.flagstoneos.api.audit.AuditService;
import com.flagstoneos.api.domain.AutomationToggle;
import com.flagstoneos.api.domain.GovernanceAudit;
import com.flagstoneos.api.domain.User;
import com.flagstoneos.api.dto.ToggleUpdateRequest;
import com.flagstoneos.api.exception.InsufficientAuthorityException;
import com.flagstoneos.api.exception.ResourceNotFoundException;
import com.flagstoneos.api.repository.AutomationToggleRepository;
import com.flagstoneos.api.repository.GovernanceAuditRepository;
import com.flagstoneos.api.repository.UserRepository;
import jakarta.validation.Valid;
import org.springframework.data.domain.Sort;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.OffsetDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/toggles")
public class ToggleController {

    private final AutomationToggleRepository toggleRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public ToggleController(
            AutomationToggleRepository toggleRepository,
            UserRepository userRepository,
            AuditService auditService
    ) {
        this.toggleRepository = toggleRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    @GetMapping
    public List<AutomationToggle> getAllToggles() {
        return toggleRepository.findAll(Sort.by(Sort.Direction.ASC, "toggleKey"));
    }

    @PatchMapping("/{key}")
    @Transactional
    public AutomationToggle updateToggle(
            @PathVariable String key,
            @RequestHeader("X-User-Id") Long actorUserId,
            @Valid @RequestBody ToggleUpdateRequest request
    ) {
        User actor = userRepository.findById(actorUserId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + actorUserId));
        if (!Boolean.TRUE.equals(actor.getActive())) {
            throw new InsufficientAuthorityException("User account is inactive: " + actor.getFullName());
        }
        if (actor.getAuthorityTier() < 4) {
            throw new InsufficientAuthorityException("Project Director authority required to modify automation toggles");
        }

        AutomationToggle toggle = toggleRepository.findById(key)
                .orElseThrow(() -> new ResourceNotFoundException("Automation toggle not found: " + key));

        toggle.setIsEnabled(request.enabled());
        toggle.setUpdatedBy(actor.getId());
        toggle.setUpdatedAt(OffsetDateTime.now());
        AutomationToggle saved = toggleRepository.save(toggle);

        auditService.record(
                toggle.getEngineName(),
                "AUTOMATION_TOGGLE",
                0L,
                "TOGGLE_UPDATED",
                key + " set to " + request.enabled()
        );

        return saved;
    }
}
