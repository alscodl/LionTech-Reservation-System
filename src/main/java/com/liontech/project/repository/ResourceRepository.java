package com.liontech.project.repository;

import com.liontech.project.domain.Resource;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ResourceRepository extends JpaRepository<Resource, Long> {
    List<Resource> findByActiveTrue();
    boolean existsBySerialNumber(String serialNumber, Long id);

}
