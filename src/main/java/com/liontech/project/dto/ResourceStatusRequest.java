package com.liontech.project.dto;

import com.liontech.project.domain.ResourceStatus;
import jakarta.validation.constraints.NotNull;

// 자원 상태 변경 요청: { "status": "MAINTENANCE" }
public record ResourceStatusRequest(
        @NotNull
        ResourceStatus status
) {}