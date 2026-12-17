# 사내 회의실 · 공용 장비 예약 관리 시스템

> `(주)라이온테크` 총무팀 의뢰 프로젝트 — 공유 자원(회의실/장비)의 이중 예약·노쇼·미반납 문제를 해결하기 위한 예약 관리 시스템

---

## 1. 프로젝트 정보
- **개발자**: 이채민
- **개발 기간**: 2026.12.04 (금) ~ 2026.12.11 (금)
- **GitHub Repository**: `LIKELION-CLD09/Proj-Part2-LeeChaeMin` (과제 제출본) · `alscodl/LionTech-Reservation-System` (개인 저장소, 제출 이후 보완 포함)
- **작동 시연 영상**: `(시연 영상 링크 입력 · 2~5분)`

### 해결한 문제
| 의뢰서의 문제 | 해결 방법 |
|---|---|
| 같은 시간대 이중 예약 | 동일 자원의 유효 예약(승인 대기·확정)과 1분이라도 겹치면 `409`로 차단, 연속 예약은 허용. 자원 행 잠금으로 동시 신청도 직렬화 |
| 점검 중 자원이 예약 목록에 노출 | 자원 상태(사용 가능·점검 중·사용 불가)를 목록에 표시하고 신규 예약 차단. 상태를 바꾸면 미래 예약은 사유와 함께 자동 반려 |
| 노쇼·미반납 이력 없음 | 관리자가 반납 확인·노쇼 처리 → 예약 상태로 이력이 남음 |
| 다른 직원 예약을 실수로 수정·삭제 | 본인 예약만 조회·취소 가능, 타인 예약은 `403`. 신청자는 요청 값이 아닌 JWT에서 식별 |

---

## 2. 기술 스택 및 선택 이유
| 영역 | 사용 기술 | 선택 / 설계 이유 |
|---|---|---|
| Backend | Java 21, Spring Boot 3.5 | 과제 기본 환경. Spring Security·Validation·JPA를 한 생태계에서 일관되게 구성 |
| Data | MySQL 8.4, Spring Data JPA (Hibernate) | 엔티티 중심으로 상태 전이 규칙을 도메인 메서드에 모아 관리. 시간 겹침·검색은 JPQL `@Query`, 동시 신청은 비관적 잠금(`PESSIMISTIC_WRITE`) |
| Auth | Spring Security + JWT (jjwt 0.12) | 무상태 인증이라 컨테이너를 재기동·확장해도 로그인이 유지되고, 토큰의 역할(role)로 DB 조회 없이 401/403 판단 |
| Docs | Swagger (springdoc-openapi 2.8) | Authorize에 JWT를 넣어 보호된 API까지 문서 화면에서 바로 테스트. 검색 조건은 `@ParameterObject`로 입력칸 제공 |
| Frontend | React 18, Vite, React Router | 실제 서비스처럼 화면에서 예약·승인 흐름을 확인. 빌드 결과는 nginx가 서빙 |
| Infra | Docker, Docker Compose, nginx | `docker compose up` 한 번으로 web·app·mysql 기동. nginx가 `/api`를 Spring으로 프록시해 같은 출처로 동작(CORS 불필요) |

### 구성도
```
브라우저 ──► web  (nginx, localhost:3000)   React 화면
              └─ /api/** ─► app  (Spring Boot, 내부 8080) ─► mysql (MySQL 8.4, 내부 3306)
Swagger: localhost:8080/swagger-ui.html
```

---

## 3. Docker Compose 원클릭 실행 방법

```bash
# 1. 저장소 클론 및 이동
git clone https://github.com/LIKELION-CLD09/Proj-Part2-LeeChaeMin.git
cd Proj-Part2-LeeChaeMin

# 2. 환경변수 파일 생성 후 빈 값(DB_PASSWORD, DB_ROOT_PASSWORD, JWT_SECRET) 채우기
cp .env.example .env

# 3. 빌드 및 실행 (기존 볼륨까지 초기화)
docker compose down -v
docker compose up -d --build

# 4. 정상 기동 확인 (mysql·app: healthy, web: Up)
docker compose ps
docker compose logs -f app
```

| 접속 | 주소 |
|---|---|
| **웹 화면** | http://localhost:3000 |
| **Swagger UI** | http://localhost:8080/swagger-ui.html |
| MySQL (선택) | `localhost:3307` / 계정은 `.env`의 `DB_USERNAME`, `DB_PASSWORD` |

- 처음 기동하면 시드 데이터(관리자·직원 계정, 회의실 6개, 장비 5종 9대)가 자동으로 들어갑니다.
- `JWT_SECRET`은 32자 이상이어야 합니다.
- 8080·3000·3307 포트를 다른 프로그램이 쓰고 있으면 기동에 실패합니다. (`docker compose logs`에서 `port is already allocated` 확인)

### 초기 테스트 계정 안내
| 역할 | 아이디(이메일) | 비밀번호 | 비고 |
|---|---|---|---|
| 총무 관리자 (`ADMIN`) | `admin@company.com` | `admin1234` | 자원 등록/상태 변경, 승인/반려/반납/노쇼 |
| 일반 직원 1 (`USER`) | `user1@company.com` | `user1234` | 예약 신청, 본인 예약 취소 |
| 일반 직원 2 (`USER`) | `user2@company.com` | `user1234` | 타인 예약 조회·취소 불가(403) 검증용 |

웹 화면의 로그인 페이지에서 "시연용 테스트 계정" 버튼을 누르면 바로 입력됩니다.

---

## 4. 구현 범위 요약 (필수 / 권장 / 선택)

| 우선순위 | 기능 항목 | 구현 여부 | 비고 / 설계 포인트 |
|:---:|---|:---:|---|
| 필수 | 회원가입 · 로그인 · 권한(`USER`/`ADMIN`) 분리 | ✅ | 가입 시 항상 USER(`Member.user()`로만 생성), BCrypt 해시, `/api/admin/**`은 ADMIN만 |
| 필수 | 공유 자원(회의실/장비) 등록 · 조회 · 상태 관리 | ✅ | 단일 테이블 + 유형별 필드, 비활성화는 소프트 삭제(`active=false`)로 이력 보존 |
| 필수 | 예약 신청 · 과거/점검중 차단 · **이중 예약 차단** | ✅ | 판정식 `기존.시작 < 새.종료 AND 기존.종료 > 새.시작`, 연속 예약 허용, 비관적 잠금 |
| 필수 | 예약 조회 · 본인 취소(403 방어) · 관리자 승인/반려/반납/노쇼 | ✅ | 상태 전이를 엔티티 메서드로 캡슐화, 허용되지 않은 전이는 `409` |
| 권장 | 입력값 검증(`@Valid`) & 공통 예외 응답(`400/401/403/404/409`) | ✅ | 모든 오류를 `{status, code, message}`로 통일 (Security 단계의 401/403 포함) |
| 권장 | 조건 필터 · 검색 · 페이징 + Swagger 문서화 | ✅ | 자원(유형·상태·인원·키워드), 예약(상태·자원·기간), 공통 `PageResponse` |
| 권장 | Multi-stage Dockerfile + Docker Compose 원클릭 실행 | ✅ | app·web 모두 Multi-stage, healthcheck로 mysql → app → web 순차 기동 |
| 선택 | 테스트/사용 화면 (React + nginx) | ✅ | 로그인, 자원 찾기·예약, 내 예약, 관리자(승인 대기·전체 예약·자원 관리·요약 수치) |
| 선택 | 동시 요청 경쟁 상태(Lock) 방어 | ✅ | 예약 신청 시 자원 행 `SELECT … FOR UPDATE`, 하루 건수 검사 전 회원 행도 잠금(보완) |

제외한 범위와 이유는 [회고 문서](./docs/RETROSPECTIVE.md#2-최종-구현-범위와-제외-범위컷오프)에 정리했습니다.

---

## 5. 테스트 실행

MySQL 없이 메모리 DB(H2)로 실행됩니다. (`src/test/resources/application-test.yml`)

```bash
./gradlew test
```

| 테스트 | 확인하는 규칙 |
|---|---|
| `ReservationTest` | 상태 전이(승인·반려·자동 반려·취소·반납·노쇼), 허용되지 않은 전이는 409 |
| `ReservationServiceTest` | 과거 시각·4시간 초과 400, 점검 중·시간 중복·하루 3건 409, 타인 예약 취소 403 |
| `ReservationRepositoryTest` | 시간 겹침 쿼리 경계값 (연속 예약 허용, 취소된 예약 제외) |

---

## 6. 제출 이후 보완 (2026.12.17)

과제 마감 후 개인 저장소로 옮겨 코드를 다시 점검하고 보완했습니다. 자세한 내용은 [회고 문서](./docs/RETROSPECTIVE.md#4-제출-이후-보완-20261217)에 있습니다.

| 구분 | 내용 |
|---|---|
| 버그 수정 | 자원 상태 변경 시 자동 반려가 예약 확정(`APPROVED`)으로 처리되던 문제 — 제출본의 수정 커밋에 실제 변경이 빠져 있던 것을 발견해 재수정 |
| 동시성 | 한 회원이 서로 다른 자원에 동시에 신청하면 하루 3건 제한을 넘을 수 있던 경쟁 조건 → 회원 행 잠금 추가 |
| 테스트 | 상태 전이·예약 규칙·겹침 쿼리 테스트 추가, H2로 DB 없이 `./gradlew test` 실행 |
| 설정 | `open-in-view: false`, 운영 프로필(`prod`)에서 SQL 로그 끔, `gradlew` 실행 권한, Dockerfile 오류 은폐(`\|\| true`) 제거 |
| 정리 | React 전환 후 남은 정적 화면 파일·보안 허용 규칙, 쓰지 않는 조회 메서드 삭제 |

---

## 7. 설계 및 회고 문서 목록
- [요구사항 정리표 & 정책 정의](./docs/requirements.md)
- [데이터베이스 ERD](./docs/erd.md)
- [API 명세서](./docs/api.md) (실행 중에는 Swagger UI에서도 확인 가능)
- [트러블슈팅 & 프로젝트 회고](./docs/RETROSPECTIVE.md)