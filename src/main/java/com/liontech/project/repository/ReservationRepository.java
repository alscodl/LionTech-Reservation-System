package com.liontech.project.repository;

import com.liontech.project.domain.Reservation;
import com.liontech.project.domain.ReservationStatus;
import com.liontech.project.domain.Resource;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.Optional;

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


    // 예약 신청 중 이 자원을 잠금 (동시 신청 시 하나씩 처리)
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Resource r where r.id = :id")
    Optional<Resource> findNyIdForUpdate(@Param("id") Long id);
}
