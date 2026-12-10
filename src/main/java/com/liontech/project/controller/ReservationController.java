package com.liontech.project.controller;

import com.liontech.project.common.PageResponse;
import com.liontech.project.dto.ReservationRequest;
import com.liontech.project.dto.ReservationResponse;
import com.liontech.project.dto.ReservationSearchCondition;
import com.liontech.project.service.ReservationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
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

    /*
     * 내 예약 목록 + 검색 + 페이징 (GET /api/reservations/me?status=APPROVED&page=0)
     * 회원 ID는 토큰에서만 가져오므로 남의 목록을 볼 방법이 없다
     * 기본 정렬: 예약 시작 일시 최신순
     */
    @GetMapping("/me")
    public ResponseEntity<PageResponse<ReservationResponse>> getMyReservations(
            @AuthenticationPrincipal Long memberId,
            @ParameterObject ReservationSearchCondition cond,
            @ParameterObject @PageableDefault(size = 10, sort = "startAt",
                    direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(reservationService.searchMyReservations(memberId, cond, pageable));
    }

    /*
     * 예약 상세 → 200 / 남의 예약이면 403 (관리자는 통과)
     * Authentication: Spring이 넣어 주는 "현재 로그인 정보" 전체. 여기서 권한(ROLE_ADMIN)을 확인한다.
     * "/me"가 "/{id}"보다 위에 있어도 Spring은 정확히 일치하는 "/me"를 먼저 고른다.
     */
    @GetMapping("/{id}")
    public ResponseEntity<ReservationResponse> getReservation(@AuthenticationPrincipal Long memberId,
                                                              Authentication authentication,
                                                              @PathVariable Long id) {
        return ResponseEntity.ok(reservationService.getReservation(memberId, isAdmin(authentication), id));
    }

    // 본인 예약 취소 → 200 / 남의 예약 403 / 시작 이후·이미 끝난 예약 409
    @PatchMapping("/{id}/cancel")
    public ResponseEntity<ReservationResponse> cancel(@AuthenticationPrincipal Long memberId,
                                                      @PathVariable Long id) {
        return ResponseEntity.ok(reservationService.cancel(memberId, id));
    }

    // 명찰의 권한 목록에 ROLE_ADMIN이 있는지 (JWT 필터에서 "ROLE_" + role로 넣어 둠)
    private boolean isAdmin(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
    }
}