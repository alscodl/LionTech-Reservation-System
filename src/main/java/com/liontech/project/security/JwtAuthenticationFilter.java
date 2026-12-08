package com.liontech.project.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.List;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter { // 요청 한 번에 딱 한 번만 실행됨

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtProvider jwtProvider;

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {

        // 1. 헤더에서 토큰 꺼내기
        String token = resolveToken(request);

        // 2. 토큰이 있고 진짜면 → 신원 등록
        if (token != null && jwtProvider.validateToken(token)) {
            Long memberId = jwtProvider.getMemberId(token);
            String role = jwtProvider.getRole(token);

            // Spring Security가 이해하는 명찰, 인증된 사용자 정보를 담는 상자
            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            memberId,                                           // 누구인지
                            null,                                               // 비밀번호 (필요 없음)
                            List.of(new SimpleGrantedAuthority("ROLE_" + role)) // 권한
                    );

            // 명찰을 이번 요청동안 유지되는 보관함에 넣기, SecurityConfig의 hasRole()이나 Controller가 이 보관함을 보고 누가 보낸 요청인지 파악
            SecurityContextHolder.getContext().setAuthentication(authentication);
        }

        // 3. 다음 단계로 넘기기 (토큰이 없거나 가짜여도 넘김), 없거나 가짜면 여기서 멈춤
        filterChain.doFilter(request, response);
    }

    // 헤더 값은 Bearer eyJhbGc ... 모양
    // resolveToken() => 앞의 Bearer와 공백 제거
    private String resolveToken(HttpServletRequest request) {
        String header = request.getHeader("Authorization");
        if (header != null && header.startsWith(BEARER_PREFIX)) {
            return header.substring(BEARER_PREFIX.length());
        }
        return null;
    }
}