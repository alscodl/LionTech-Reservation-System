package com.liontech.project.domain;

import com.liontech.project.common.exception.BusinessException;
import com.liontech.project.common.exception.ErrorCode;
import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "reservations", indexes = {
        @Index(name = "idx_reservation_resource_time", columnList = "resource_id, start_at"),
        @Index(name = "idx_reservation_member_time", columnList = "member_id, start_at")
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Reservation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "member_id", nullable = false)
    private Member member;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "resource_id", nullable = false)
    private Resource resource;

    @Column(nullable = false)
    private LocalDateTime startAt;

    @Column(nullable = false)
    private LocalDateTime endAt;

    @Column(nullable = false, length = 255)
    private String purpose;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "VARCHAR(20)")
    private ReservationStatus status;

    @Column(length = 255)
    private String rejectReason;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private LocalDateTime updatedAt;

    // === 생성: 신청 직후는 항상 승인 대기 (requirements 5-2)
    public static Reservation create(Member member, Resource resource,
                                     LocalDateTime startAt, LocalDateTime endAt, String purpose) {
        Reservation r = new Reservation();
        r.member = member;
        r.resource = resource;
        r.startAt = startAt;
        r.endAt = endAt;
        r.purpose = purpose;
        r.status = ReservationStatus.PENDING;
        return r;
    }

    // === 상태 전이 (requirements 4)

    // 승인: PENDING -> APPROVED
    public void approve() {
        requireStatus(ReservationStatus.PENDING);
        this.status = ReservationStatus.APPROVED;
    }

    // 관리자 반려: PENDING -> REJECTED
    public void reject(String reason) {
        requireStatus(ReservationStatus.PENDING);
        this.status = ReservationStatus.REJECTED;
        this.rejectReason = reason;
    }

    // 시스템 자동 반려: PENDING, APPROVED -> REJECTED
    public void rejectBySystem(String reason) {
        requireStatus(ReservationStatus.PENDING, ReservationStatus.APPROVED);
        this.status = ReservationStatus.APPROVED;
        this.rejectReason = reason;
    }

    // 본인 취소: PENDING, APPROVED → CANCELED (이용 시작 전에만)
    public void cancel(LocalDateTime now) {
        requireStatus(ReservationStatus.PENDING, ReservationStatus.APPROVED);

        if(!now.isBefore(startAt)){
            throw new BusinessException(ErrorCode.INVALID_STATUS_TRANSITION,
                    "이용 시작 이후에는 취소할 수 없습니다.");
        }
        this.status = ReservationStatus.CANCELED;
    }

    // 반납 확인: APPROVED → COMPLETED
    public void complete() {
        requireStatus(ReservationStatus.APPROVED);
        this.status = ReservationStatus.COMPLETED;
    }

    // 노쇼: APPROVED → NO_SHOW
    public void markNoShow() {
        requireStatus(ReservationStatus.APPROVED);
        this.status = ReservationStatus.NO_SHOW;
    }

    // 본인 예약인지
    public boolean isOwnedBy(Long memberId) {
        return member.getId().equals(memberId);
    }

    // 현재 상태가 허용 목록에 없으면 409
    private void requireStatus(ReservationStatus... allowed) {
        for (ReservationStatus s : allowed) {
            if (this.status == s) {
                return;
            }
        }
        throw new BusinessException(ErrorCode.INVALID_STATUS_TRANSITION,
                "현재 상태(" + status + ")에서는 처리할 수 없습니다.");
    }
}
