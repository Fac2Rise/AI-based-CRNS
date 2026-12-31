package com.aiBased.convo_host.config;

import com.aiBased.convo_host.filter.JwtAuthFilter;
import com.aiBased.convo_host.model.Staff;
import com.aiBased.convo_host.repository.UserRepository;
import jakarta.servlet.DispatcherType;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Autowired
    private JwtAuthFilter jwtAuthFilter;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    // Automatically inserts default staff operator into PostgreSQL if not present
    @Bean
    public CommandLineRunner initDatabase(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder) {
        return args -> {
            if (userRepository.findByUsername("operator").isEmpty()) {
                Staff defaultOperator = new Staff(
                        "operator",
                        passwordEncoder.encode("password123"),
                        "Convocation Operations"
                );
                userRepository.save(defaultOperator);
                System.out.println(">>> Seeded default Staff 'operator' into PostgreSQL database.");
            }
        };
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED))
                )
                .authorizeHttpRequests(auth -> auth
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/error").permitAll()
                        .requestMatchers("/api/auth/**").permitAll()
                        .requestMatchers("/api/students/intake").permitAll()
                        .requestMatchers("/api/students/extract-embedding").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/students/me/intake").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/phonetics/status").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/phonetics/generate").authenticated()
                        .requestMatchers("/api/phonetics/batch-generate", "/api/phonetics/students/**")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/students/active-embeddings").authenticated()
                        .requestMatchers(HttpMethod.GET, "/api/students", "/api/students/*")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .requestMatchers(HttpMethod.GET, "/api/ceremonies").authenticated()
                        .requestMatchers(HttpMethod.POST, "/api/ceremonies")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/ceremonies/{id}")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/students")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/students/*")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .requestMatchers(HttpMethod.PATCH, "/api/students/*/readiness")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/students/*")
                        .hasAnyAuthority("STAFF", "ADMIN", "ROLE_STAFF", "ROLE_ADMIN")
                        .anyRequest().authenticated()
                );

        // Add the JWT filter before the standard UsernamePasswordAuthenticationFilter
        http.addFilterBefore(jwtAuthFilter, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }
}
