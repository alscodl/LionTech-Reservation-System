package com.liontech.project.common;

import com.liontech.project.domain.Member;
import com.liontech.project.repository.MemberRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Component
@RequiredArgsConstructor
public class DataInitializer implements CommandLineRunner {

    private final MemberRepository memberRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${seed.admin-password}")
    private String adminPassword;

    @Value("${seed.user-password}")
    private String userPassword;

    @Override
    @Transactional      // 안의 작업 하나로 묶기, 3개 중 하나라도 실패하면 다 취소
    public void run(String ... args) {
        if (memberRepository.count() > 0) {
            log.info("시드 데이터가 이미 있습니다.");
            return;
        }

        memberRepository.save(Member.admin("admin@company.com",
                passwordEncoder.encode(adminPassword), "총무 관리자"));

        memberRepository.save(Member.admin("user1@company.com",
                passwordEncoder.encode(userPassword), "직원1"));

        memberRepository.save(Member.admin("user2@company.com",
                passwordEncoder.encode(userPassword), "직원2"));
    }

}
