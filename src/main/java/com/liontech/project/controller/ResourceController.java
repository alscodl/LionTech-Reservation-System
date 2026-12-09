package com.liontech.project.controller;

import com.liontech.project.dto.ResourceResponse;
import com.liontech.project.service.ResourceService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/resources")
public class ResourceController {

    private final ResourceService resourceService;

    // 활성 자원 목록 -> 200
    @GetMapping
    public ResponseEntity<List<ResourceResponse>> getResources(){
        return ResponseEntity.ok(resourceService.getResources());
    }

    // 자원 상세 -> 200
    @GetMapping("/{id}")
    public ResponseEntity<ResourceResponse> getResource(@PathVariable Long id) {
        return ResponseEntity.ok(resourceService.getResource(id));
    }
}
