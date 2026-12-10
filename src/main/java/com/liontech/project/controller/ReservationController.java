package com.liontech.project.controller;

import com.liontech.project.dto.ReservationRequest;
import com.liontech.project.dto.ReservationResponse;
import com.liontech.project.service.ReservationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

// 직원·관리자 공용 예약 API. /api/admin이 아니라서 로그인만 하면 호출 가능 (토큰 없으면 401)
@RestController
@RequestMapping("/api/reservations")
@RequiredArgsConstructor
public class ReservationController {

    private final ReservationService reservationService;

    /*
     * 예약 신청 → 201
     * @AuthenticationPrincipal: JWT 필터가 명찰(principal)에 넣어 둔 로그인 회원 ID를 꺼냄.
     *   신청자를 요청 본문에서 받으면 남의 ID로 예약할 수 있으니, 위조할 수 없는 토큰 값만 믿는다.
     *   필터에서 Long으로 넣었으므로 여기서도 Long으로 받는다.
     */
    @PostMapping
    public ResponseEntity<ReservationResponse> create(@AuthenticationPrincipal Long memberId,
                                                      @Valid @RequestBody ReservationRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(reservationService.create(memberId, req));
    }
}