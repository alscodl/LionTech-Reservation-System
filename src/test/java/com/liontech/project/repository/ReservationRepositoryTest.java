package com.liontech.project.repository;

import com.liontech.project.domain.Member;
import com.liontech.project.domain.Reservation;
import com.liontech.project.domain.ReservationStatus;
import com.liontech.project.domain.Resource;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.test.context.ActiveProfiles;

import java.time.LocalDateTime;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

// 시간 겹침 판정 쿼리를 실제 DB(H2)에서 경계값으로 검증
@DataJpaTest
@ActiveProfiles("test")
class ReservationRepositoryTest {

    private static final List<ReservationStatus> ACTIVE =
            List.of(ReservationStatus.PENDING, ReservationStatus.APPROVED);

    @Autowired TestEntityManager em;
    @Autowired ReservationRepository reservationRepository;

    private Resource room;

    // 기존 예약: 10:00 ~ 11:00
    private final LocalDateTime ten = LocalDateTime.of(2030, 1, 10, 10, 0);
    private final LocalDateTime eleven = ten.plusHours(1);

    @BeforeEach
    void setUp() {
        Member member = em.persist(Member.user("user1@company.com", "encoded", "직원1"));
        room = em.persist(Resource.meetingRoom("소회의실 A", "4인용", "3층 301호", 4, "화이트보드"));
        em.persist(Reservation.create(member, room, ten, eleven, "주간 회의"));
        em.flush();
    }

    private boolean overlaps(LocalDateTime start, LocalDateTime end) {
        return reservationRepository.existsOverlap(room.getId(), ACTIVE, start, end);
    }

    @Test
    @DisplayName("시작이 걸침·끝이 걸침·완전히 포함 → 겹침")
    void overlapCases() {
        assertThat(overlaps(ten.minusMinutes(30), ten.plusMinutes(30))).isTrue();    // 09:30~10:30
        assertThat(overlaps(ten.plusMinutes(30), eleven.plusMinutes(30))).isTrue();  // 10:30~11:30
        assertThat(overlaps(ten.plusMinutes(15), ten.plusMinutes(45))).isTrue();     // 10:15~10:45
        assertThat(overlaps(ten.minusHours(1), eleven.plusHours(1))).isTrue();       // 09:00~12:00
    }

    @Test
    @DisplayName("끝과 시작이 맞닿는 연속 예약 → 겹치지 않음")
    void adjacentIsAllowed() {
        assertThat(overlaps(eleven, eleven.plusHours(1))).isFalse();   // 11:00~12:00
        assertThat(overlaps(ten.minusHours(1), ten)).isFalse();        // 09:00~10:00
    }

    @Test
    @DisplayName("취소·반려된 예약은 시간을 차지하지 않음")
    void inactiveStatusIgnored() {
        Reservation existing = reservationRepository.findAll().get(0);
        existing.cancel(ten.minusDays(1));
        em.flush();

        assertThat(overlaps(ten, eleven)).isFalse();
    }
}
