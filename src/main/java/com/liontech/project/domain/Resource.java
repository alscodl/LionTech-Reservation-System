package com.liontech.project.domain;

import jakarta.persistence.*;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "resources")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Resource {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // ===== 공통 =====
    @Column(nullable = false, length = 100)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "VARCHAR(20)")
    private ResourceType type;

    @Column(length = 500)
    private String description;

    @Column(nullable = false, length = 100)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "VARCHAR(20)")
    private ResourceStatus status;

    @Column(nullable = false)
    private boolean active;

    // ===== 회의실 전용 =====
    private Integer capacity;

    @Column(length = 255)
    private String amenities;

    // ===== 장비 전용 =====
    @Column(length = 50)
    private String category;

    @Column(length = 100)
    private String modelName;

    @Column(unique = true, length = 100)
    private String serialNumber;

    // ===== 시간 =====
    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(nullable = false)
    private LocalDateTime updatedAt;


    // ===== 생성 =====
    public static Resource meetingRoom(String name, String description, String location,
                                       Integer capacity, String amenities) {
        Resource r = new Resource();
        r.type = ResourceType.MEETING_ROOM;
        r.applyCommon(name, description, location);
        r.capacity = capacity;
        r.amenities = amenities;
        return r;
    }

    public static Resource equipment(String name, String description, String location,
                                     String category, String modelName, String serialNumber) {
        Resource r = new Resource();
        r.type = ResourceType.EQUIPMENT;
        r.applyCommon(name, description, location);
        r.category = category;
        r.modelName = modelName;
        r.serialNumber = serialNumber;
        return r;
    }

    private void applyCommon(String name, String description, String location) {
        this.name = name;
        this.description = description;
        this.location = location;
        this.status = ResourceStatus.AVAILABLE;   // 등록 직후는 항상 사용 가능
        this.active = true;
    }

    // ===== 수정 (유형은 못 바꿈) =====
    public void updateMeetingRoom(String name, String description, String location,
                                  Integer capacity, String amenities) {
        this.name = name;
        this.description = description;
        this.location = location;
        this.capacity = capacity;
        this.amenities = amenities;
    }

    public void updateEquipment(String name, String description, String location,
                                String category, String modelName, String serialNumber) {
        this.name = name;
        this.description = description;
        this.location = location;
        this.category = category;
        this.modelName = modelName;
        this.serialNumber = serialNumber;
    }

    // ===== 상태 변경 =====
    public void changeStatus(ResourceStatus status) {
        this.status = status;
    }

    public void deactivate() {
        this.active = false;
    }

    // 예약 가능한지 (예약 기능에서 사용)
    public boolean isReservable() {
        return active && status == ResourceStatus.AVAILABLE;
    }
}