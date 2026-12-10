package com.liontech.project.service;

import com.liontech.project.common.exception.BusinessException;
import com.liontech.project.common.exception.ErrorCode;
import com.liontech.project.domain.Member;
import com.liontech.project.domain.Reservation;
import com.liontech.project.domain.ReservationStatus;
import com.liontech.project.domain.Resource;
import com.liontech.project.dto.ReservationRequest;
import com.liontech.project.dto.ReservationResponse;
import com.liontech.project.repository.MemberRepository;
import com.liontech.project.repository.ReservationRepository;
import com.liontech.project.repository.ResourceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)   // 기본은 읽기 전용, 쓰는 메서드만 따로 @Transactional
public class ReservationService {

    // 시간을 차지하는 유효 예약 상태 (취소·반려·반납·노쇼는 비교 대상 제외)
    static final List<ReservationStatus> ACTIVE_STATUSES =
            List.of(ReservationStatus.PENDING, ReservationStatus.APPROVED);

    // 운영 정책 (requirements 5-4)
    private static final Duration MAX_DURATION = Duration.ofHours(4);  // 1회 최대 4시간
    private static final int DAILY_LIMIT = 3;                          // 하루 최대 3건

    private final ReservationRepository reservationRepository;
    private final ResourceRepository resourceRepository;
    private final MemberRepository memberRepository;

    // 예약 신청 → 201 (memberId는 요청 본문이 아니라 로그인 토큰에서 받음)
    @Transactional
    public ReservationResponse create(Long memberId, ReservationRequest req) {
        LocalDateTime start = req.startAt();
        LocalDateTime end = req.endAt();

        // 1. 시간 검증 → 400 (DB 안 봐도 되니 가장 먼저)
        validateTime(start, end);

        // 2. 자원 조회 + 잠금 → 없거나 비활성이면 404
        Resource resource = resourceRepository.findByIdForUpdate(req.resourceId())
                .filter(Resource::isActive)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND));

        // 3. 점검 중·사용 불가 → 409
        if (!resource.isReservable()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_AVAILABLE);
        }

        // 4. 같은 자원의 유효 예약과 시간이 겹치면 → 409 (연속 예약은 허용)
        if (reservationRepository.existsOverlap(resource.getId(), ACTIVE_STATUSES, start, end)) {
            throw new BusinessException(ErrorCode.RESERVATION_TIME_OVERLAP);
        }

        // 5. 같은 날(0시~다음 날 0시) 유효 예약이 이미 3건이면 → 409
        LocalDateTime dayStart = start.toLocalDate().atStartOfDay();
        long todayCount = reservationRepository.countDailyReservations(
                memberId, ACTIVE_STATUSES, dayStart, dayStart.plusDays(1));
        if (todayCount >= DAILY_LIMIT) {
            throw new BusinessException(ErrorCode.DAILY_LIMIT_EXCEEDED);
        }

        // 6. 저장 (상태는 Entity가 PENDING으로 설정)
        Member member = memberRepository.findById(memberId)
                .orElseThrow(() -> new BusinessException(ErrorCode.MEMBER_NOT_FOUND));
        Reservation reservation = Reservation.create(member, resource, start, end, req.purpose());

        return ReservationResponse.from(reservationRepository.save(reservation));
    }

    // 과거 시각 / 시작 >= 종료 / 4시간 초과 → 400
    private void validateTime(LocalDateTime start, LocalDateTime end) {
        if (start.isBefore(LocalDateTime.now())) {
            throw new BusinessException(ErrorCode.INVALID_RESERVATION_TIME,
                    "현재 시각 이전으로는 예약할 수 없습니다.");
        }
        if (!start.isBefore(end)) {
            throw new BusinessException(ErrorCode.INVALID_RESERVATION_TIME,
                    "종료 일시는 시작 일시보다 나중이어야 합니다.");
        }
        if (Duration.between(start, end).compareTo(MAX_DURATION) > 0) {
            throw new BusinessException(ErrorCode.INVALID_RESERVATION_TIME,
                    "1회 최대 4시간까지 예약할 수 있습니다.");
        }
    }
}
