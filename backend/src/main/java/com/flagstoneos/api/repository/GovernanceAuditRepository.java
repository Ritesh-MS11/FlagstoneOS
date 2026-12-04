package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.GovernanceAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface GovernanceAuditRepository extends JpaRepository<GovernanceAudit, Long> {
    List<GovernanceAudit> findAllByOrderByCreatedAtDesc();
}
