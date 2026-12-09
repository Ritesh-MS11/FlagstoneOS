package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.PtwChecklistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PtwChecklistItemRepository extends JpaRepository<PtwChecklistItem, Long> {
    List<PtwChecklistItem> findByPermitIdOrderByIdAsc(Long permitId);
    List<PtwChecklistItem> findByPermitIdAndIsMandatoryTrueAndIsVerifiedFalse(Long permitId);
}
