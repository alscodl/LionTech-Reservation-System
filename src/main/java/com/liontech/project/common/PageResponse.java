package com.liontech.project.common;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/*
 * 페이징 응답 공통 형식: { content, page, size, totalElements, totalPages, last }
 * Spring의 Page를 그대로 응답하면 내부 필드가 잔뜩 나오고 형식이 버전마다 달라질 수 있어서,
 * 필요한 정보만 담은 우리 형식으로 바꿔서 내보낸다.
 */
public record PageResponse<T>(
        List<T> content,       // 이번 페이지의 데이터
        int page,              // 현재 페이지 번호 (0부터)
        int size,              // 페이지 크기
        long totalElements,    // 조건에 맞는 전체 개수
        int totalPages,        // 전체 페이지 수
        boolean last           // 마지막 페이지인지
) {
    // Page<Entity> → PageResponse<DTO> 변환. mapper에 ResourceResponse::from 같은 변환 함수를 넘긴다
    public static <E, T> PageResponse<T> of(Page<E> page, Function<E, T> mapper) {
        return new PageResponse<>(
                page.getContent().stream().map(mapper).toList(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isLast()
        );
    }
}