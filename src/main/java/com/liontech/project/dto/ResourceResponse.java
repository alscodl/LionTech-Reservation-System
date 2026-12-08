package com.liontech.project.dto;

import com.liontech.project.domain.Resource;
import com.liontech.project.domain.ResourceStatus;
import com.liontech.project.domain.ResourceType;

// 자원 응답 (목록·상세 공통). 다른 유형의 필드는 null로 나감
public record ResourceResponse(
        Long id,
        String name,
        ResourceType type,
        String description,
        String location,
        ResourceStatus status,
        Integer capacity,
        String amenities,
        String category,
        String modelName,
        String serialNumber
) {
    public static ResourceResponse from(Resource r) {
        return new ResourceResponse(
                r.getId(),
                r.getName(),
                r.getType(),
                r.getDescription(),
                r.getLocation(),
                r.getStatus(),
                r.getCapacity(),
                r.getAmenities(),
                r.getCategory(),
                r.getModelName(),
                r.getSerialNumber()
        );
    }
}