package com.liontech.project.dto;

public record TokenResponse(
        String accessToken,
        String tokenType,
        Long expiresIn
){}


