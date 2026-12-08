package com.liontech.project.dto;

import com.liontech.project.domain.ResourceType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// 자원 등록·수정 공통 요청 (유형별 필수값은 Service에서 검사)
public record ResourceRequest(
        @NotBlank @Size(max = 100)
        String name,

        @NotNull
        ResourceType type,

        @Size(max = 500)
        String description,

        @NotBlank @Size(max = 100)
        String location,

        // ===== 회의실 전용 =====
        @Min(1)
        Integer capacity,

        @Size(max = 255)
        String amenities,

        // ===== 장비 전용 =====
        @Size(max = 50)
        String category,

        @Size(max = 100)
        String modelName,

        @Size(max = 100)
        String serialNumber
) {}