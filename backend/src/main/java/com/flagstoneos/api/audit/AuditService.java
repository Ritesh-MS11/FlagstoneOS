package com.flagstoneos.api.audit;

import com.flagstoneos.api.auth.Role;
import com.flagstoneos.api.domain.GovernanceAudit;
import com.flagstoneos.api.domain.User;
import com.flagstoneos.api.repository.GovernanceAuditRepository;
import com.flagstoneos.api.repository.UserRepository;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;

@Service
public class AuditService {

    private final GovernanceAuditRepository auditRepository;
    private final UserRepository userRepository;

    public AuditService(GovernanceAuditRepository auditRepository, UserRepository userRepository) {
        this.auditRepository = auditRepository;
        this.userRepository = userRepository;
    }

    public void record(String engineName, String entityType, Long entityId, String actionType, String justification) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String actorEmail = (auth != null && auth.isAuthenticated()) ? auth.getName() : null;

        User actor = (actorEmail != null) ? userRepository.findByEmailIgnoreCase(actorEmail).orElse(null) : null;

        GovernanceAudit audit = new GovernanceAudit();
        if (actor != null) {
            audit.setActorUserId(actor.getId());
            audit.setActorTier(actor.getAuthorityTier());
            audit.setActorEmail(actor.getEmail());
            audit.setActorName(actor.getFullName());
            audit.setActorRole(Role.fromTier(actor.getAuthorityTier()).name());
        } else if (actorEmail != null && !"anonymousUser".equals(actorEmail)) {
            audit.setActorUserId(0L);
            audit.setActorTier((short) 0);
            audit.setActorEmail(actorEmail);
            audit.setActorRole(
                    auth.getAuthorities().stream()
                            .map(a -> a.getAuthority().replace("ROLE_", ""))
                            .findFirst()
                            .orElse("UNKNOWN")
            );
        } else {
            audit.setActorUserId(0L);
            audit.setActorTier((short) 0);
            audit.setActorEmail("SYSTEM");
            audit.setActorName("System");
            audit.setActorRole("SYSTEM");
        }
        audit.setEngineName(engineName);
        audit.setEntityType(entityType);
        audit.setEntityId(entityId != null ? entityId : 0L);
        audit.setActionType(actionType);
        audit.setJustification(justification);
        audit.setCreatedAt(OffsetDateTime.now());
        auditRepository.save(audit);
    }
}
