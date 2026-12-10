package com.liontech.project.controller;

import com.liontech.project.common.PageResponse;
import com.liontech.project.dto.RejectRequest;
import com.liontech.project.dto.ReservationResponse;
import com.liontech.project.dto.ReservationSearchCondition;
import com.liontech.project.service.ReservationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

// 관리자 전용 예약 처리. /api/admin/** 이라 SecurityConfig가 ADMIN만 통과시킴 (직원은 403)
// 상태 처리는 "바꾼다"는 행위라 PATCH, 성공 시 바뀐 예약을 200으로 돌려준다.
@RestController
@RequestMapping("/api/admin/reservations")
@RequiredArgsConstructor
public class AdminReservationController {

    private final ReservationService reservationService;

    /*
     * 전체 예약 현황 + 검색 + 페이징
     * 대시보드 용도: 승인 대기 목록 ?status=PENDING / 오늘의 예약 ?from=오늘0시&to=내일0시
     */
    @GetMapping
    public ResponseEntity<PageResponse<ReservationResponse>> getAll(
            @ParameterObject ReservationSearchCondition cond,
            @ParameterObject @PageableDefault(size = 10, sort = "startAt",
                    direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(reservationService.searchAllReservations(cond, pageable));
    }

    // 승인: 승인 대기 → 예약 확정
    @PatchMapping("/{id}/approve")
    public ResponseEntity<ReservationResponse> approve(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.approve(id));
    }

    // 반려: 승인 대기 → 예약 반려 (사유 필수, 비어 있으면 400)
    @PatchMapping("/{id}/reject")
    public ResponseEntity<ReservationResponse> reject(@PathVariable Long id,
                                                      @Valid @RequestBody RejectRequest req) {
        return ResponseEntity.ok(reservationService.reject(id, req.reason()));
    }

    // 반납 확인: 예약 확정 → 이용/반납 완료
    @PatchMapping("/{id}/complete")
    public ResponseEntity<ReservationResponse> complete(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.complete(id));
    }

    // 노쇼: 예약 확정 → 노쇼
    @PatchMapping("/{id}/no-show")
    public ResponseEntity<ReservationResponse> markNoShow(@PathVariable Long id) {
        return ResponseEntity.ok(reservationService.markNoShow(id));
    }
}