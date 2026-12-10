package com.liontech.project.controller;

import com.liontech.project.common.PageResponse;
import com.liontech.project.dto.ResourceResponse;
import com.liontech.project.dto.ResourceSearchCondition;
import com.liontech.project.service.ResourceService;
import lombok.RequiredArgsConstructor;
import org.springdoc.core.annotations.ParameterObject;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/resources")
public class ResourceController {

    private final ResourceService resourceService;

    /*
     * 자원 목록 + 검색 + 페이징 (GET /api/resources?type=MEETING_ROOM&minCapacity=6&page=0&size=10)
     * @ParameterObject: DTO 필드와 페이징 값을 Swagger에 쿼리 입력칸으로 하나씩 펼쳐 보여 준다
     * @PageableDefault: page·size·sort를 안 보내면 쓸 기본값 (10개씩, id 오름차순)
     */
    @GetMapping
    public ResponseEntity<PageResponse<ResourceResponse>> getResources(
            @ParameterObject ResourceSearchCondition cond,
            @ParameterObject @PageableDefault(size = 10, sort = "id") Pageable pageable) {
        return ResponseEntity.ok(resourceService.searchResources(cond, pageable));
    }

    // 자원 상세 -> 200
    @GetMapping("/{id}")
    public ResponseEntity<ResourceResponse> getResource(@PathVariable Long id) {
        return ResponseEntity.ok(resourceService.getResource(id));
    }
}
