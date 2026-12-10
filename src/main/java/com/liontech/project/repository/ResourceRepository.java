package com.liontech.project.repository;

import com.liontech.project.domain.Resource;
import com.liontech.project.domain.ResourceStatus;
import com.liontech.project.domain.ResourceType;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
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

    /*
     * 자원 조건 검색 + 페이징 (활성 자원만)
     * (:x is null or 조건): 값이 비어 있으면 그 조건을 통째로 건너뛴다 → 조건을 골라서 조합할 수 있음
     * concat('%', :keyword, '%'): 앞뒤에 아무 글자나 와도 되는 부분 일치 검색 (LIKE)
     * Pageable을 마지막 인자로 넘기면 Spring이 limit/offset과 정렬, 전체 개수 쿼리를 알아서 붙인다
     */
    @Query("""
            select r from Resource r
            where r.active = true
              and (:type is null or r.type = :type)
              and (:status is null or r.status = :status)
              and (:minCapacity is null or r.capacity >= :minCapacity)
              and (:keyword is null
                   or r.name like concat('%', :keyword, '%')
                   or r.location like concat('%', :keyword, '%'))
            """)
    Page<Resource> search(@Param("type") ResourceType type,
                          @Param("status") ResourceStatus status,
                          @Param("minCapacity") Integer minCapacity,
                          @Param("keyword") String keyword,
                          Pageable pageable);

}
