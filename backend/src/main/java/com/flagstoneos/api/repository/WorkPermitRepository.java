package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.WorkPermit;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface WorkPermitRepository extends JpaRepository<WorkPermit, Long> {
    long countByPermitCodeStartingWith(String prefix);
    boolean existsByPermitCode(String permitCode);
    List<WorkPermit> findByZoneIdAndStatusIn(Long zoneId, List<String> statuses);
}
