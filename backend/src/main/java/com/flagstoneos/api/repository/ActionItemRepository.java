package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.ActionItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ActionItemRepository extends JpaRepository<ActionItem, Long> {
    List<ActionItem> findByCurrentMeetingIdOrderByIdAsc(Long meetingId);
    List<ActionItem> findByCurrentMeetingIdAndStatusIn(Long meetingId, List<String> statuses);
    List<ActionItem> findByStatusInAndCurrentMeetingIdNotOrderByDueDateAsc(List<String> statuses, Long excludeMeetingId);
    List<ActionItem> findByZoneIdAndIsGateBlockerTrueAndStatusIn(Long zoneId, List<String> statuses);
    long countByPersistentCodeStartingWith(String prefix);
    boolean existsByPersistentCode(String persistentCode);
}
