package com.liontech.project.repository;

import com.liontech.project.domain.Member;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MemberRepository extends JpaRepository <Member, Long>{
    boolean existsByEmail(String mail);
    Optional<Member> findByEmail(String email);
    // Optional이 없을 경우, 해당 이메일의 회원이 없으면 null을 반환
    // -> 반환 타입을 Optional로 할 경우, 빈 상자를 반환 -> 나중에 비어 있으면 예외를 던지라고 할 수 있음
}
