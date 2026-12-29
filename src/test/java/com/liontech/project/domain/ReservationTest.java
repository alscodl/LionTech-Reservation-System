package com.liontech.project.domain;

import com.liontech.project.common.exception.BusinessException;
import com.liontech.project.common.exception.ErrorCode;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

// 예약 상태 전이 규칙 (requirements 4) — DB 없이 엔티티만으로 검증
class ReservationTest {

    private static final LocalDateTime START = LocalDateTime.of(2030, 1, 10, 10, 0);
    private static final LocalDateTime END = START.plusHours(1);

    // 상태 전이만 보므로 회원·자원은 비워 둔다
    private Reservation pending() {
        return Reservation.create(null, null, START, END, "주간 회의");
    }

    private Reservation approved() {
        Reservation r = pending();
        r.approve();
        return r;
    }

    @Test
    @DisplayName("신청 직후는 항상 승인 대기")
    void create_isPending() {
        assertThat(pending().getStatus()).isEqualTo(ReservationStatus.PENDING);
    }

    @Test
    @DisplayName("승인 대기 → 승인, 이미 승인된 예약을 다시 승인하면 409")
    void approve() {
        Reservation r = approved();
        assertThat(r.getStatus()).isEqualTo(ReservationStatus.APPROVED);

        assertThatThrownBy(r::approve)
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATUS_TRANSITION);
    }

    @Test
    @DisplayName("시스템 자동 반려는 확정 예약도 REJECTED로 바꾸고 사유를 남긴다 (자동 반려 버그 회귀 방지)")
    void rejectBySystem_fromApproved() {
        Reservation r = approved();

        r.rejectBySystem("자원 상태 변경(MAINTENANCE)으로 인한 자동 반려");

        assertThat(r.getStatus()).isEqualTo(ReservationStatus.REJECTED);
        assertThat(r.getRejectReason()).contains("MAINTENANCE");
    }

    @Test
    @DisplayName("관리자 반려는 승인 대기만 가능")
    void reject_onlyPending() {
        Reservation r = approved();

        assertThatThrownBy(() -> r.reject("사유"))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATUS_TRANSITION);
    }

    @Test
    @DisplayName("이용 시작 전에는 취소 가능, 시작 시각부터는 취소 불가")
    void cancel_beforeStartOnly() {
        Reservation ok = pending();
        ok.cancel(START.minusMinutes(1));
        assertThat(ok.getStatus()).isEqualTo(ReservationStatus.CANCELED);

        Reservation late = pending();
        assertThatThrownBy(() -> late.cancel(START))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_STATUS_TRANSITION);
    }

    @Test
    @DisplayName("반납·노쇼는 확정 예약만 가능")
    void completeAndNoShow_onlyApproved() {
        Reservation done = approved();
        done.complete();
        assertThat(done.getStatus()).isEqualTo(ReservationStatus.COMPLETED);

        Reservation noShow = approved();
        noShow.markNoShow();
        assertThat(noShow.getStatus()).isEqualTo(ReservationStatus.NO_SHOW);

        assertThatThrownBy(() -> pending().complete())
                .isInstanceOf(BusinessException.class);
    }
}
