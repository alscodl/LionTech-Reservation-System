package com.liontech.project.repository;

import com.liontech.project.domain.Member;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface MemberRepository extends JpaRepository <Member, Long>{
    boolean existsByEmail(String mail);
    Optional<Member> findByEmail(String email);
    // Optional이 없을 경우, 해당 이메일의 회원이 없으면 null을 반환
    // -> 반환 타입을 Optional로 할 경우, 빈 상자를 반환 -> 나중에 비어 있으면 예외를 던지라고 할 수 있음

    // 예약 신청 중 이 회원을 잠금 → 같은 회원의 동시 신청이 "하루 3건" 검사를 함께 통과하지 못하게 함
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Member m where m.id = :id")
    Optional<Member> findByIdForUpdate(@Param("id") Long id);
}
