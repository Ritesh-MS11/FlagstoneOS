package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.ActionItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ActionItemRepository extends JpaRepository<ActionItem, Long> {
    List<ActionItem> findByZoneIdAndIsGateBlockerTrueAndStatusIn(Long zoneId, List<String> statuses);
}
