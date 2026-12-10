package com.liontech.project.dto;

import com.liontech.project.domain.Reservation;
import com.liontech.project.domain.ReservationStatus;

import java.time.LocalDateTime;

// 예약 응답 (신청·조회·상태 변경 공통)
public record ReservationResponse(
        Long id,
        Long resourceId,
        String resourceName,
        Long memberId,
        String memberName,
        LocalDateTime startAt,
        LocalDateTime endAt,
        String purpose,
        ReservationStatus status,
        String rejectReason
) {
    public static ReservationResponse from(Reservation r) {
        return new ReservationResponse(
                r.getId(),
                r.getResource().getId(),
                r.getResource().getName(),
                r.getMember().getId(),
                r.getMember().getName(),
                r.getStartAt(),
                r.getEndAt(),
                r.getPurpose(),
                r.getStatus(),
                r.getRejectReason()
        );
    }
}