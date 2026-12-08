package com.liontech.project.controller;

import com.liontech.project.dto.LoginRequest;
import com.liontech.project.dto.MemberResponse;
import com.liontech.project.dto.SignupRequest;
import com.liontech.project.dto.TokenResponse;
import com.liontech.project.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    // 회원 가입 -> 201 created
    @PostMapping("/signup")
    public ResponseEntity<MemberResponse> signup(@Valid @RequestBody SignupRequest req){
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.signup(req));
    }

    // 로그인 -> 200 + accessToken
    @PostMapping("/login")
    public ResponseEntity<TokenResponse> login(@Valid @RequestBody LoginRequest req){
        return ResponseEntity.ok(authService.login(req));
    }
}
