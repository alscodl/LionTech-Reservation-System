package com.liontech.project.domain;

public enum ReservationStatus {
    PENDING,    // 승인 대기
    APPROVED,   // 예약 확정
    REJECTED,   // 예약 반려
    CANCELED,   // 예약 취소
    COMPLETED,  // 이용/반납 완료
    NO_SHOW     // 노쇼
}
