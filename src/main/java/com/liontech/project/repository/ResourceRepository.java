package com.liontech.project.repository;

import com.liontech.project.domain.Resource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ResourceRepository extends JpaRepository<Resource, Long> {
    // 활성 자원 목록
    List<Resource> findByActiveTrue();

    // 등록 시 관리 번호 중복 검사
    boolean existsBySerialNumber(String serialNumber);

    // 수정 시 관리 번호 중복 검사 (나 자신은 제외)
    boolean existsBySerialNumberAndIdNot(String serialNumber, Long id);

}
