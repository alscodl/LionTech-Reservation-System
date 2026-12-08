package com.liontech.project.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.liontech.project.common.ErrorResponse;
import com.liontech.project.common.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.security.access.AccessDeniedException;

@Component
@RequiredArgsConstructor
public class JwtAccessDeniedHandler implements AccessDeniedHandler {    // Spring Security가 미리 정해둔 약속 -> 403일 때 해당 메서드를 불러줌

    private final ObjectMapper objectMapper;    // Java 객체를 JSON 문자열로 바꿔주는 도구

    @Override
    public void handle(HttpServletRequest request,
                       HttpServletResponse response,
                       AccessDeniedException accessDeniedException) throws IOException {
        ErrorCode code = ErrorCode.FORBIDDEN;

        response.setStatus(code.getStatus().value());                   // 403
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);      // JSON으로 보냄
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());   // 한글 깨짐 방지
        response.getWriter().write(
                objectMapper.writeValueAsString(ErrorResponse.of(code, code.getMessage()))
        );
    }
}