package com.liontech.project.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class SwaggerConfig {

    private static final String SCHEME_NAME = "bearerAuth";

    @Bean
    public OpenAPI openAPI() {
        return new OpenAPI()
                // 문서 제목·설명
                .info(new Info()
                        .title("사내 회의실·공용 장비 예약 시스템 API")
                        .description("(주)라이온테크 자원 예약 관리 백엔드")
                        .version("v1"))
                // "Bearer 토큰" 방식의 인증을 쓴다고 등록
                .components(new Components()
                        .addSecuritySchemes(SCHEME_NAME, new SecurityScheme()
                                .type(SecurityScheme.Type.HTTP)
                                .scheme("bearer")
                                .bearerFormat("JWT")))
                // 모든 API에 이 인증을 적용 → Authorize 버튼 생김
                .addSecurityItem(new SecurityRequirement().addList(SCHEME_NAME));
    }
}