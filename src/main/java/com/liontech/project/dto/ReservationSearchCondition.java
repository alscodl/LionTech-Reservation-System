package com.liontech.project.dto;

import com.liontech.project.domain.ReservationStatus;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;
import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDateTime;

/*
 * 예약 검색 조건 (쿼리 파라미터). 비워 둔 조건은 검색에서 빠진다.
 * 기간은 "예약 시작 일시"가 from 이상, to 미만인 예약 (하루 조회 = 그날 0시 ~ 다음 날 0시)
 * @DateTimeFormat: 쿼리 문자열(2026-12-11T00:00:00)을 LocalDateTime으로 바꿔 준다.
 *   JSON 본문은 Jackson이 바꿔 주지만, 쿼리 파라미터는 이게 있어야 변환된다.
 */
@Getter
@Setter
public class ReservationSearchCondition {

    @Schema(description = "예약 상태 (비우면 전체)")
    private ReservationStatus status;

    @Schema(description = "자원 ID (비우면 전체)", example = "1")
    private Long resourceId;

    @Schema(description = "조회 기간 시작 - 예약 시작 일시 이상", example = "2026-12-11T00:00:00")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    private LocalDateTime from;

    @Schema(description = "조회 기간 끝 - 예약 시작 일시 미만", example = "2026-12-12T00:00:00")
    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME)
    private LocalDateTime to;
}