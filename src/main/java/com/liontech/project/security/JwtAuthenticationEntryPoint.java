// GlobalExceptionHandler는 Controller 안에서 난 예외만 잡음
// 401, 403은 Controller에 도착하기도 전에, Security 단계에서 막힘 -> GlobalExceptionHandler까지 안 감
// 처리기가 없으면 Spring Security가 기본 응답을 보냄 -> {status, code, message} 형식이 아닌 빈 본문이나 다른 모양 나감
// = 그래서 Security 전용 처리기를 만듦

package com.liontech.project.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.liontech.project.common.ErrorResponse;
import com.liontech.project.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

@Component
@RequiredArgsConstructor
public class JwtAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final ObjectMapper objectMapper;

    @Override
    public void commence(HttpServletRequest request,
                         HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        ErrorCode code = ErrorCode.UNAUTHORIZED;

        response.setStatus(code.getStatus().value());                   // 401
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);      // JSON으로 보냄
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());   // 한글 깨짐 방지
        response.getWriter().write(
                objectMapper.writeValueAsString(ErrorResponse.of(code, code.getMessage()))
        );
    }
}
