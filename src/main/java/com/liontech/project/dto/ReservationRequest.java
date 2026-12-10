package com.liontech.project.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

// 예약 신청: { resourceId, startAt, endAt, purpose }
public record ReservationRequest(
        @NotNull
        Long resourceId,

        @NotNull
        LocalDateTime startAt,

        @NotNull
        LocalDateTime endAt,

        @NotBlank @Size(max = 255)
        String purpose
) {}
