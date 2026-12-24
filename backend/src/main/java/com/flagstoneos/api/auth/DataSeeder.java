package com.flagstoneos.api.auth;

import com.flagstoneos.api.domain.User;
import com.flagstoneos.api.repository.UserRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.crypto.password.PasswordEncoder;

@Configuration
public class DataSeeder {

    @Bean
    CommandLineRunner seedUsers(UserRepository userRepo, PasswordEncoder encoder) {
        return args -> {
            seedIfMissing(userRepo, encoder, "director@cmrl.in", "Arjun Menon", "CMRL", Role.PROJECT_DIRECTOR);
            seedIfMissing(userRepo, encoder, "safety@cmrl.in", "Kavitha Rao", "CMRL", Role.SAFETY_OFFICER);
            seedIfMissing(userRepo, encoder, "engineer@cmrl.in", "Vikram Nair", "CMRL", Role.ENGINEER);
            seedIfMissing(userRepo, encoder, "contractor@cmrl.in", "Suresh K (L&T)", "L&T", Role.CONTRACTOR_MEP);
        };
    }

    private void seedIfMissing(
            UserRepository repo,
            PasswordEncoder encoder,
            String email,
            String name,
            String organization,
            Role role
    ) {
        if (repo.findByEmailIgnoreCase(email).isEmpty()) {
            User u = new User();
            u.setEmail(email);
            u.setFullName(name);
            u.setOrganization(organization);
            u.setAuthorityTier(role.getTier());
            u.setPasswordHash(encoder.encode("Flagstone@2026"));
            u.setActive(true);
            repo.save(u);
        }
    }
}
