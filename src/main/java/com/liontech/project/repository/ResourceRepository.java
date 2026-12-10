package com.liontech.project.repository;

import com.liontech.project.domain.Resource;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ResourceRepository extends JpaRepository<Resource, Long> {
    // 활성 자원 목록
    List<Resource> findByActiveTrue();

    // 등록 시 관리 번호 중복 검사
    boolean existsBySerialNumber(String serialNumber);

    // 수정 시 관리 번호 중복 검사 (나 자신은 제외)
    boolean existsBySerialNumberAndIdNot(String serialNumber, Long id);

    // 예약 신청 중 이 자원을 잠금 (동시 신청 시 하나씩 처리)
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from Resource r where r.id = :id")
    Optional<Resource> findByIdForUpdate(@Param("id") Long id);

}
