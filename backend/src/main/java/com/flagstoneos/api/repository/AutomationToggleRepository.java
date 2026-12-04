package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.AutomationToggle;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AutomationToggleRepository extends JpaRepository<AutomationToggle, String> {
}
