# 사내 회의실 · 공용 장비 예약 관리 시스템

> `(주)라이온테크` 총무팀 의뢰 프로젝트 — 공유 자원(회의실/장비)의 이중 예약·노쇼·미반납 문제를 해결하기 위한 예약 관리 백엔드 시스템

---

## 1. 프로젝트 정보
- **개발자**: 이채민
- **개발 기간**: 2026.12.04 (금) ~ 2026.12.11 (금)
- **GitHub Repository**: `LIKELION-CLD09/Proj-Part2-LeeChaeMin`
- **작동 시연 영상**: `(시연 영상 링크 또는 리포 내 경로 입력 · 2~5분)`

---

## 2. 기술 스택 및 선택 이유
| 영역 | 사용 기술 | 선택 / 설계 이유 |
|---|---|---|
| Backend | Java 21, Spring Boot 3.x | (작성) |
| Data / Auth | MySQL 8.x, JPA / MyBatis, Spring Security(JWT / Session) | (선택한 인증·ORM 방식과 이유를 간단히 정리) |
| Docs | Swagger (Springdoc OpenAPI) | (작성) |
| Infra | Docker, Docker Compose | (작성) |

---

## 3. Docker Compose 원클릭 실행 방법

```bash
# 1. 저장소 클론 및 이동
git clone https://github.com/LIKELION-CLD09/Proj-Part2-LeeChaeMin.git
cd Proj-Part2-LeeChaeMin

# 2. (필요 시) 환경변수 설정
# cp .env.example .env

# 3. 빌드 및 실행
docker compose down -v
docker compose up -d --build

# 4. 로그 및 정상 기동 확인
docker compose ps
docker compose logs -f
```

- **애플리케이션 접속 주소**: `http://localhost:8080`
- **Swagger UI 주소**: `http://localhost:8080/swagger-ui/index.html`

### 초기 테스트 계정 안내
| 역할 | 아이디(또는 이메일) | 비밀번호 | 비고 |
|---|---|---|---|
| 총무 관리자 (`ADMIN`) | `(입력)` | `(입력)` | 자원 등록/상태 변경, 승인/반려 |
| 일반 직원 1 (`USER`) | `(입력)` | `(입력)` | 예약 신청, 본인 예약 취소 |
| 일반 직원 2 (`USER`) | `(입력)` | `(입력)` | 타인 예약 취소 불가(403) 검증용 |

---

## 4. 구현 범위 요약 (필수 / 권장 / 선택)

| 우선순위 | 기능 항목 | 구현 여부 | 비고 / 설계 포인트 |
|:---:|---|:---:|---|
| 필수 | 회원가입 · 로그인 · 권한(`USER`/`ADMIN`) 분리 | ✅ / ⬜ | |
| 필수 | 공유 자원(회의실/장비) 등록 · 조회 · 상태 관리 | ✅ / ⬜ | |
| 필수 | 예약 신청 · 과거/점검중 차단 · **이중 예약 차단** | ✅ / ⬜ | |
| 필수 | 예약 조회 · 본인 취소(403 방어) · 관리자 승인/반려/반납/노쇼 | ✅ / ⬜ | |
| 권장 | 입력값 검증(`@Valid`) & 공통 예외 응답(`400/401/403/404/409`) | ✅ / ⬜ | |
| 권장 | 조건 필터 · 검색 · 페이징 + Swagger 문서화 | ✅ / ⬜ | |
| 권장 | Multi-stage Dockerfile + Docker Compose 원클릭 실행 | ✅ / ⬜ | |
| 선택 | (직접 선택한 자율 확장 기능 기재) | ✅ / ⬜ | |

---

## 5. 설계 및 회고 문서 목록
- [요구사항 정리표 & 정책 정의](./docs/requirements.md)
- [데이터베이스 ERD](./docs/erd.png) *(또는 `./docs/erd.md`)*
- [API 명세서](./docs/api.md) *(또는 Swagger 캡처)*
- [트러블슈팅 & 프로젝트 회고](./docs/RETROSPECTIVE.md)
