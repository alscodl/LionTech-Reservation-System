package com.liontech.project.dto;

import com.liontech.project.domain.ResourceStatus;
import com.liontech.project.domain.ResourceType;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Getter;
import lombok.Setter;

/*
 * 자원 검색 조건 (쿼리 파라미터). 비워 둔 조건은 검색에서 빠진다.
 * Controller에서 @ParameterObject로 받으면 Swagger가 필드마다 입력칸을 만들어 준다.
 * @Setter: 쿼리 파라미터(?type=...)를 이 객체에 채워 넣을 때 Spring이 setter를 사용한다.
 */
@Getter
@Setter
public class ResourceSearchCondition {

    @Schema(description = "자원 유형 (비우면 전체)")
    private ResourceType type;

    @Schema(description = "자원 상태 (비우면 전체)")
    private ResourceStatus status;

    @Schema(description = "최소 수용 인원 (회의실만 해당, 이상)", example = "6")
    private Integer minCapacity;

    @Schema(description = "이름 또는 위치 키워드 (부분 일치)", example = "회의실")
    private String keyword;
}