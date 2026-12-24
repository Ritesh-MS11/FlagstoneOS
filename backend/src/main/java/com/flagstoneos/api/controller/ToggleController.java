package com.flagstoneos.api.controller;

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
    private final GovernanceAuditRepository auditRepository;

    public ToggleController(
            AutomationToggleRepository toggleRepository,
            UserRepository userRepository,
            GovernanceAuditRepository auditRepository
    ) {
        this.toggleRepository = toggleRepository;
        this.userRepository = userRepository;
        this.auditRepository = auditRepository;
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

        GovernanceAudit audit = new GovernanceAudit();
        audit.setActorUserId(actor.getId());
        audit.setActorTier(actor.getAuthorityTier());
        audit.setEngineName(toggle.getEngineName());
        audit.setEntityType("AUTOMATION_TOGGLE");
        audit.setEntityId(0L);
        audit.setActionType("TOGGLE_UPDATED");
        audit.setJustification(key + " set to " + request.enabled());
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);

        return saved;
    }
}
