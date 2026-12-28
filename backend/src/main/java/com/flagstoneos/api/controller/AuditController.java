package com.flagstoneos.api.controller;

import com.flagstoneos.api.domain.GovernanceAudit;
import com.flagstoneos.api.repository.GovernanceAuditRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/audit")
public class AuditController {

    private final GovernanceAuditRepository auditRepository;

    public AuditController(GovernanceAuditRepository auditRepository) {
        this.auditRepository = auditRepository;
    }

    @PreAuthorize("hasAnyRole('PROJECT_DIRECTOR', 'SAFETY_OFFICER', 'ENGINEER')")
    @GetMapping
    public List<GovernanceAudit> getAuditLog() {
        return auditRepository.findAllByOrderByCreatedAtDesc();
    }
}
