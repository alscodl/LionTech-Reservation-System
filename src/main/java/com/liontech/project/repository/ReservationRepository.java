package com.liontech.project.repository;

import com.liontech.project.domain.Reservation;
import com.liontech.project.domain.ReservationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface ReservationRepository extends JpaRepository<Reservation, Long> {

    // 같은 자원에 시간이 겹치는 유효 예약이 있는지
    @Query("""
            select count(r) > 0 from Reservation r
            where r.resource.id = :resourceId
              and r.status in :statuses
              and r.startAt < :endAt
              and r.endAt > :startAt
            """)
    boolean existsOverlap(@Param("resourceId") Long resourceId,
                          @Param("statuses") Collection<ReservationStatus> statuses,
                          @Param("startAt") LocalDateTime startAt,
                          @Param("endAt") LocalDateTime endAt);

    // 한 회원이 특정 날짜에 가진 유효 예약 수 (하루 3건 제한)
    @Query("""
            select count(r) from Reservation r
            where r.member.id = :memberId
              and r.status in :statuses
              and r.startAt >= :dayStart
              and r.startAt < :nextDayStart
            """)
    long countDailyReservations(@Param("memberId") Long memberId,
                                @Param("statuses") Collection<ReservationStatus> statuses,
                                @Param("dayStart") LocalDateTime dayStart,
                                @Param("nextDayStart") LocalDateTime nextDayStart);

    /*
     * 내 예약 목록 (최근 예약이 위로)
     * @EntityGraph: 예약을 가져올 때 회원·자원도 한 번에 같이 가져온다.
     *   없으면 응답을 만들면서 예약마다 회원·자원을 따로 조회해서 쿼리가 예약 수만큼 늘어난다(N+1 문제).
     */
    @EntityGraph(attributePaths = {"member", "resource"})
    List<Reservation> findByMemberIdOrderByStartAtDesc(Long memberId);  // 시작 시각 내림차순 (최근이 위)

    // 관리자용 전체 예약 목록 (최근 예약이 위로)
    @EntityGraph(attributePaths = {"member", "resource"})
    List<Reservation> findAllByOrderByStartAtDesc();    // 조건 없이 전부, 정렬만

    /*
     * 자원을 점검 중으로 바꾸면 미래 예약을 자동 반려한다. 여기서는 반려할 예약이 어떤 것들인지 조회
     * 자동 반려 대상: 특정 자원의 "아직 시작 안 한" 유효 예약 (requirements 5-6)
     * StartAtAfter → start_at > :now  (이미 이용 중인 예약은 제외)
     */
    List<Reservation> findByResourceIdAndStatusInAndStartAtAfter(
            Long resourceId, Collection<ReservationStatus> statuses, LocalDateTime now);

    /*
     * 예약 조건 검색 + 페이징
     * memberId가 null이면 전체(관리자), 값이 있으면 그 회원의 예약만(직원 내 예약)
     * → 쿼리 하나로 직원용·관리자용을 같이 쓴다
     * @EntityGraph: 회원·자원을 한 번에 가져와 N+1 방지
     */
    @EntityGraph(attributePaths = {"member", "resource"})
    @Query("""
            select r from Reservation r
            where (:memberId is null or r.member.id = :memberId)
              and (:status is null or r.status = :status)
              and (:resourceId is null or r.resource.id = :resourceId)
              and (:from is null or r.startAt >= :from)
              and (:to is null or r.startAt < :to)
            """)
    Page<Reservation> search(@Param("memberId") Long memberId,
                             @Param("status") ReservationStatus status,
                             @Param("resourceId") Long resourceId,
                             @Param("from") LocalDateTime from,
                             @Param("to") LocalDateTime to,
                             Pageable pageable);
}
