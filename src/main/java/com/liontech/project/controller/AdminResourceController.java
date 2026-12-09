package com.liontech.project.controller;

import com.liontech.project.domain.ResourceStatus;
import com.liontech.project.dto.ResourceRequest;
import com.liontech.project.dto.ResourceResponse;
import com.liontech.project.dto.ResourceStatusRequest;
import com.liontech.project.service.ResourceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/admin/resources")
public class AdminResourceController {

    private final ResourceService resourceService;

    // 등록 -> 200
    @PostMapping
    public ResponseEntity<ResourceResponse> create(@Valid @RequestBody ResourceRequest req){
        return ResponseEntity.status(HttpStatus.CREATED).body(resourceService.create(req));
    }

    // 수정 -> 200
    @PutMapping("/{id}")
    public ResponseEntity<ResourceResponse> update(@PathVariable Long id,
                                                   @Valid @RequestBody ResourceRequest req){
        return ResponseEntity.ok(resourceService.update(id, req));
    }

    // 상태 변경 -> 200
    @PatchMapping("/{id}/status")
    public ResponseEntity<ResourceResponse> changeStatus(@PathVariable Long id,
                                                         @Valid @RequestBody ResourceStatusRequest req){
        return ResponseEntity.ok(resourceService.changeStatus(id, req));
    }

    // 비활성화 -> 204 (본문 없음)
    @DeleteMapping("/{id}")
    public ResponseEntity<ResourceResponse> deactivate(@Valid @RequestBody Long id){
        resourceService.deactivate(id);
        return ResponseEntity.noContent().build();
    }
}
