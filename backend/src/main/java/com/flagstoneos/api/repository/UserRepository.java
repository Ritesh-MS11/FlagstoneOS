package com.flagstoneos.api.repository;

import com.flagstoneos.api.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UserRepository extends JpaRepository<User, Long> {
}
