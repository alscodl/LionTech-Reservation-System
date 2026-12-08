package com.liontech.project.dto;

import com.liontech.project.domain.Member;
import com.liontech.project.domain.Role;

// 응답에 password 넣으면 안 됨
public record MemberResponse (Long id, String email, String name, Role role) {
    public static MemberResponse from(Member member){
        return new MemberResponse(
                member.getId(),
                member.getEmail(),
                member.getName(),
                member.getRole()
        );
    }
}
