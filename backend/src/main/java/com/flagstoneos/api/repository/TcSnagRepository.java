package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.TcSnag;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface TcSnagRepository extends JpaRepository<TcSnag, Long> {
    List<TcSnag> findByTestPackIdOrderByIdAsc(Long testPackId);
}
