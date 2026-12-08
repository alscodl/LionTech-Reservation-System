package com.liontech.project.service;

import com.liontech.project.common.exception.BusinessException;
import com.liontech.project.common.exception.ErrorCode;
import com.liontech.project.domain.Member;
import com.liontech.project.dto.LoginRequest;
import com.liontech.project.dto.MemberResponse;
import com.liontech.project.dto.SignupRequest;
import com.liontech.project.dto.TokenResponse;
import com.liontech.project.repository.MemberRepository;
import com.liontech.project.security.JwtProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
@RequiredArgsConstructor
public class AuthService {

    private final MemberRepository memberRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;

    @Transactional
    public MemberResponse signup(SignupRequest req) {
        // 1. 이메일 중복 검사 -> 중복이면 409
        if (memberRepository.existsByEmail(req.email())) {
            throw new BusinessException(ErrorCode.DUPLICATE_EMAIL);
        }

        // 비밀번호 해시 + USER로만 생성 (ADMIN 생성 불가)
        Member member = Member.user(
                req.email(),
                passwordEncoder.encode((req.password())),
                req.name()
        );

        // 저장 후 생성된 id 반환
        return MemberResponse.from(memberRepository.save(member));
    }

    public TokenResponse login(LoginRequest req) {
        Member member = memberRepository.findByEmail(req.email())
                .orElseThrow(() -> new BusinessException(ErrorCode.LOGIN_FAILED));

        if (!passwordEncoder.matches(req.password(), member.getPassword())){
            throw new BusinessException(ErrorCode.LOGIN_FAILED);
        }

        String accessToken = jwtProvider.createToken(member.getId(), member.getRole());
        return new TokenResponse(accessToken, "Bearer", jwtProvider.getExpirationSeconds());
    }
}

