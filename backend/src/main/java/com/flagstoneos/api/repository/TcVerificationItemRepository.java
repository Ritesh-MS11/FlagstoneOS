package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.TcVerificationItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TcVerificationItemRepository extends JpaRepository<TcVerificationItem, Long> {
    List<TcVerificationItem> findByTestPackIdOrderByIdAsc(Long testPackId);
    List<TcVerificationItem> findByTestPackIdAndIsMandatoryTrueAndIsVerifiedFalse(Long testPackId);
}
