package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.Meeting;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MeetingRepository extends JpaRepository<Meeting, Long> {
    Optional<Meeting> findTopByOrderByIdDesc();
    Optional<Meeting> findTopByStatusOrderByIdDesc(String status);
    List<Meeting> findAllByOrderByMeetingDateDescIdDesc();
}
