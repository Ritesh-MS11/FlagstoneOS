package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.Zone;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ZoneRepository extends JpaRepository<Zone, Long> {
}
