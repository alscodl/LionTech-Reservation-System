package com.liontech.project.service;

import com.liontech.project.common.exception.BusinessException;
import com.liontech.project.common.exception.ErrorCode;
import com.liontech.project.domain.Member;
import com.liontech.project.domain.Reservation;
import com.liontech.project.domain.ReservationStatus;
import com.liontech.project.domain.Resource;
import com.liontech.project.domain.ResourceStatus;
import com.liontech.project.dto.ReservationRequest;
import com.liontech.project.dto.ReservationResponse;
import com.liontech.project.repository.MemberRepository;
import com.liontech.project.repository.ReservationRepository;
import com.liontech.project.repository.ResourceRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

// 예약 신청·취소 규칙 — 저장소는 가짜(Mock)로 두고 Service 판단만 검증
@ExtendWith(MockitoExtension.class)
class ReservationServiceTest {

    private static final Long MEMBER_ID = 1L;
    private static final Long RESOURCE_ID = 10L;

    @Mock ReservationRepository reservationRepository;
    @Mock ResourceRepository resourceRepository;
    @Mock MemberRepository memberRepository;

    @InjectMocks ReservationService reservationService;

    private Member member;
    private Resource room;
    private LocalDateTime start;

    @BeforeEach
    void setUp() {
        member = Member.user("user1@company.com", "encoded", "직원1");
        ReflectionTestUtils.setField(member, "id", MEMBER_ID);   // 저장 없이 id만 채움

        room = Resource.meetingRoom("소회의실 A", "4인용", "3층 301호", 4, "화이트보드");
        ReflectionTestUtils.setField(room, "id", RESOURCE_ID);

        start = LocalDateTime.now().plusDays(1).withHour(10).withMinute(0).withSecond(0).withNano(0);
    }

    private ReservationRequest request(LocalDateTime s, LocalDateTime e) {
        return new ReservationRequest(RESOURCE_ID, s, e, "주간 회의");
    }

    @Test
    @DisplayName("정상 신청 → 승인 대기로 저장")
    void create_success() {
        when(resourceRepository.findByIdForUpdate(RESOURCE_ID)).thenReturn(Optional.of(room));
        when(reservationRepository.existsOverlap(eq(RESOURCE_ID), anyCollection(), any(), any())).thenReturn(false);
        when(memberRepository.findByIdForUpdate(MEMBER_ID)).thenReturn(Optional.of(member));
        when(reservationRepository.countDailyReservations(eq(MEMBER_ID), anyCollection(), any(), any())).thenReturn(0L);
        when(reservationRepository.save(any(Reservation.class))).thenAnswer(inv -> inv.getArgument(0));

        ReservationResponse res = reservationService.create(MEMBER_ID, request(start, start.plusHours(1)));

        assertThat(res.status()).isEqualTo(ReservationStatus.PENDING);
        assertThat(res.memberId()).isEqualTo(MEMBER_ID);
    }

    @Test
    @DisplayName("과거 시각 → 400, 잠금(DB 조회)까지 가지 않음")
    void create_pastTime() {
        LocalDateTime past = LocalDateTime.now().minusHours(1);

        assertThatThrownBy(() -> reservationService.create(MEMBER_ID, request(past, past.plusHours(1))))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_RESERVATION_TIME);
        verifyNoInteractions(resourceRepository);
    }

    @Test
    @DisplayName("4시간 초과 → 400")
    void create_tooLong() {
        assertThatThrownBy(() -> reservationService.create(MEMBER_ID, request(start, start.plusHours(5))))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.INVALID_RESERVATION_TIME);
    }

    @Test
    @DisplayName("점검 중인 자원 → 409")
    void create_maintenance() {
        room.changeStatus(ResourceStatus.MAINTENANCE);
        when(resourceRepository.findByIdForUpdate(RESOURCE_ID)).thenReturn(Optional.of(room));

        assertThatThrownBy(() -> reservationService.create(MEMBER_ID, request(start, start.plusHours(1))))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.RESOURCE_NOT_AVAILABLE);
    }

    @Test
    @DisplayName("시간이 겹치는 유효 예약이 있으면 → 409, 저장하지 않음")
    void create_overlap() {
        when(resourceRepository.findByIdForUpdate(RESOURCE_ID)).thenReturn(Optional.of(room));
        when(reservationRepository.existsOverlap(eq(RESOURCE_ID), anyCollection(), any(), any())).thenReturn(true);

        assertThatThrownBy(() -> reservationService.create(MEMBER_ID, request(start, start.plusHours(1))))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.RESERVATION_TIME_OVERLAP);
        verify(reservationRepository, never()).save(any());
    }

    @Test
    @DisplayName("같은 날 이미 3건 → 409 (회원 잠금 후 검사)")
    void create_dailyLimit() {
        when(resourceRepository.findByIdForUpdate(RESOURCE_ID)).thenReturn(Optional.of(room));
        when(reservationRepository.existsOverlap(eq(RESOURCE_ID), anyCollection(), any(), any())).thenReturn(false);
        when(memberRepository.findByIdForUpdate(MEMBER_ID)).thenReturn(Optional.of(member));
        when(reservationRepository.countDailyReservations(eq(MEMBER_ID), anyCollection(), any(), any())).thenReturn(3L);

        assertThatThrownBy(() -> reservationService.create(MEMBER_ID, request(start, start.plusHours(1))))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.DAILY_LIMIT_EXCEEDED);
    }

    @Test
    @DisplayName("남의 예약 취소 → 403 (IDOR 방어)")
    void cancel_othersReservation() {
        Member other = Member.user("user2@company.com", "encoded", "직원2");
        ReflectionTestUtils.setField(other, "id", 2L);
        Reservation othersReservation = Reservation.create(other, room, start, start.plusHours(1), "회의");
        when(reservationRepository.findById(100L)).thenReturn(Optional.of(othersReservation));

        assertThatThrownBy(() -> reservationService.cancel(MEMBER_ID, 100L))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.FORBIDDEN);
        assertThat(othersReservation.getStatus()).isEqualTo(ReservationStatus.PENDING);
    }
}
