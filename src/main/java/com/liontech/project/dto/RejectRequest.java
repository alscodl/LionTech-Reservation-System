package com.liontech.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// 관리자 반려 요청. 사유는 필수 (requirements 4장: 반려 사유 반드시 입력·기록)
// @NotBlank: null, "", "   " 모두 막는다 → 비어 있으면 400 INVALID_INPUT
public record RejectRequest(
        @NotBlank @Size(max = 255)
        String reason
) {}