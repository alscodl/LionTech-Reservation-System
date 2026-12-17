package com.liontech.project.service;

import com.liontech.project.common.PageResponse;
import com.liontech.project.common.exception.BusinessException;
import com.liontech.project.common.exception.ErrorCode;
import com.liontech.project.domain.Member;
import com.liontech.project.domain.Reservation;
import com.liontech.project.domain.ReservationStatus;
import com.liontech.project.domain.Resource;
import com.liontech.project.dto.ReservationRequest;
import com.liontech.project.dto.ReservationResponse;
import com.liontech.project.dto.ReservationSearchCondition;
import com.liontech.project.repository.MemberRepository;
import com.liontech.project.repository.ReservationRepository;
import com.liontech.project.repository.ResourceRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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

        // 5. 회원 조회 + 잠금 → 같은 날(0시~다음 날 0시) 유효 예약이 이미 3건이면 409
        //    자원 잠금만으로는 "다른 자원 2곳에 동시 신청"이 둘 다 3건 검사를 통과할 수 있어 회원도 잠근다
        //    잠금 순서는 항상 자원 → 회원 (순서를 고정해 교착 상태 방지)
        Member member = memberRepository.findByIdForUpdate(memberId)
                .orElseThrow(() -> new BusinessException(ErrorCode.MEMBER_NOT_FOUND));
        LocalDateTime dayStart = start.toLocalDate().atStartOfDay();
        long todayCount = reservationRepository.countDailyReservations(
                memberId, ACTIVE_STATUSES, dayStart, dayStart.plusDays(1));
        if (todayCount >= DAILY_LIMIT) {
            throw new BusinessException(ErrorCode.DAILY_LIMIT_EXCEEDED);
        }

        // 6. 저장 (상태는 Entity가 PENDING으로 설정)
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

    // ===== 직원: 조회·취소 =====

    // 내 예약 검색 (memberId를 고정해서 넘기므로 남의 예약은 절대 안 나옴)
    public PageResponse<ReservationResponse> searchMyReservations(Long memberId,
                                                                  ReservationSearchCondition cond,
                                                                  Pageable pageable) {
        return search(memberId, cond, pageable);
    }

    // 공통 검색. 기간이 거꾸로면(from >= to) 400
    private PageResponse<ReservationResponse> search(Long memberId,
                                                     ReservationSearchCondition cond,
                                                     Pageable pageable) {
        if (cond.getFrom() != null && cond.getTo() != null && !cond.getFrom().isBefore(cond.getTo())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "조회 기간의 시작은 끝보다 앞이어야 합니다.");
        }
        Page<Reservation> page = reservationRepository.search(
                memberId, cond.getStatus(), cond.getResourceId(), cond.getFrom(), cond.getTo(), pageable);
        return PageResponse.of(page, ReservationResponse::from);
    }

    /*
     * 예약 상세 → 없으면 404, 남의 예약이면 403 (관리자는 전체 조회 가능)
     * isAdmin은 Controller가 토큰의 권한을 보고 넘겨준다.
     * 순서: 먼저 존재(404) → 그다음 소유권(403). api.md의 검사 순서와 같다.
     */
    public ReservationResponse getReservation(Long memberId, boolean isAdmin, Long reservationId) {
        Reservation reservation = findReservation(reservationId);
        if (!isAdmin && !reservation.isOwnedBy(memberId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        return ReservationResponse.from(reservation);
    }

    /*
     * 본인 예약 취소 → 남의 예약이면 403, 시작 이후거나 이미 끝난 예약이면 409
     * 관리자도 남의 예약은 취소 불가 (남의 예약을 끝낼 땐 사유가 남는 반려를 쓴다)
     * 상태 검사(409)는 Entity의 cancel()이 한다 → Service는 소유권만 본다.
     */
    @Transactional
    public ReservationResponse cancel(Long memberId, Long reservationId) {
        Reservation reservation = findReservation(reservationId);
        if (!reservation.isOwnedBy(memberId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN);
        }
        reservation.cancel(LocalDateTime.now());
        return ReservationResponse.from(reservation);   // save() 없이 변경 감지로 반영
    }

    // ===== 관리자: 조회·상태 처리 =====
    // 권한(ADMIN) 검사는 SecurityConfig의 /api/admin/** 규칙이 이미 했으므로 여기선 안 한다.

    // 전체 예약 검색 (관리자, memberId 조건 없음)
    public PageResponse<ReservationResponse> searchAllReservations(ReservationSearchCondition cond,
                                                                   Pageable pageable) {
        return search(null, cond, pageable);
    }

    // 승인: 승인 대기 → 예약 확정 (다른 상태면 Entity가 409)
    @Transactional
    public ReservationResponse approve(Long reservationId) {
        Reservation reservation = findReservation(reservationId);
        reservation.approve();
        return ReservationResponse.from(reservation);
    }

    // 반려: 승인 대기 → 예약 반려 (사유는 DTO의 @NotBlank가 이미 검사)
    @Transactional
    public ReservationResponse reject(Long reservationId, String reason) {
        Reservation reservation = findReservation(reservationId);
        reservation.reject(reason);
        return ReservationResponse.from(reservation);
    }

    // 반납 확인: 예약 확정 → 이용/반납 완료
    @Transactional
    public ReservationResponse complete(Long reservationId) {
        Reservation reservation = findReservation(reservationId);
        reservation.complete();
        return ReservationResponse.from(reservation);
    }

    // 노쇼: 예약 확정 → 노쇼
    @Transactional
    public ReservationResponse markNoShow(Long reservationId) {
        Reservation reservation = findReservation(reservationId);
        reservation.markNoShow();
        return ReservationResponse.from(reservation);
    }

    // ===== 시스템: 자원 상태 변경 시 자동 반려 (requirements 5-6) =====

    /*
     * 특정 자원의 "아직 시작 안 한" 유효 예약을 모두 반려하고, 반려한 건수를 돌려준다.
     * ResourceService가 상태 변경·비활성화할 때 부른다.
     * 호출한 쪽의 트랜잭션 안에서 실행되므로, 자원 변경과 자동 반려가 한 묶음으로 처리된다.
     */
    @Transactional
    public int rejectFutureReservations(Long resourceId, String reason) {
        List<Reservation> targets = reservationRepository
                .findByResourceIdAndStatusInAndStartAtAfter(resourceId, ACTIVE_STATUSES, LocalDateTime.now());
        targets.forEach(r -> r.rejectBySystem(reason));
        return targets.size();
    }

    // ===== 내부 도우미 =====

    // 예약 찾기 → 없으면 404 (여러 메서드에서 공통으로 사용)
    private Reservation findReservation(Long reservationId) {
        return reservationRepository.findById(reservationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESERVATION_NOT_FOUND));
    }
}
