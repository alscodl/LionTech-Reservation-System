package com.liontech.project.security;


import com.liontech.project.domain.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Component
public class JwtProvider {

    private final SecretKey key;
    private final long expirationMs;

    // yml 값을 받아서 도장 (key)를 만들어 둠
    public JwtProvider(@Value("${jwt.secret}") String secret,
                       @Value("${jwt.expiration-ms}") long expirationMs){
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
        this.expirationMs=expirationMs;
    }

    // 1. 토큰 발급
    public String createToken(Long memberId, Role role){
        Date now = new Date();

        return Jwts.builder()
                .subject(String.valueOf(memberId))  // 누구의 토큰인지
                .claim("role", role.name())   // 역할
                .issuedAt(now)                      // 발급 시각
                .expiration(new Date(now.getTime() + expirationMs)) // 만료 시각
                .signWith(key)                      // 도장 찍기
                .compact();                         // 문자열로 완성

    }

    // 도장 확인 + 내용물 꺼내기 (실패하면 예외)
    private Claims parseClaims(String token){
        return Jwts.parser()
                .verifyWith(key)
                .build()
                .parseSignedClaims(token)
                .getPayload();

    }

    // 2. 토큰 검사 (만료/위조일 시 false)
    public boolean validateToken(String token){
        try{
            parseClaims(token);
            return true;
        }catch (JwtException | IllegalArgumentException e){
            return false;
        }
    }

    // 3. 토큰에서 정보 꺼내기
    public Long getMemberId(String token){
        return Long.valueOf(parseClaims(token).getSubject());
    }

    public String getRole(String token){
        return parseClaims(token).get("role", String.class);
    }

    // 로그인 응답의 expiresIn(초)용
    public long getExpirationSeconds(){
        return expirationMs / 1000;
    }
}
