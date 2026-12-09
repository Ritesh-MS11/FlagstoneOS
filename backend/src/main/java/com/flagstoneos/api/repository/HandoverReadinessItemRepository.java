package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.HandoverReadinessItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface HandoverReadinessItemRepository extends JpaRepository<HandoverReadinessItem, Long> {
    List<HandoverReadinessItem> findByHandoverIdOrderByIdAsc(Long handoverId);
    List<HandoverReadinessItem> findByHandoverIdAndIsMandatoryTrueAndIsCompletedFalse(Long handoverId);
}
