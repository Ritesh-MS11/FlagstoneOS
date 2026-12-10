package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.TcTestPack;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TcTestPackRepository extends JpaRepository<TcTestPack, Long> {
    List<TcTestPack> findByZoneId(Long zoneId);
    List<TcTestPack> findByPrerequisiteTestId(Long prerequisiteTestId);
    List<TcTestPack> findByZoneIdAndTriggersEnergizedTrueAndStatus(Long zoneId, String status);
    boolean existsByTestCode(String testCode);
}
