# API 명세

## 공통

- **Base URL:** `http://localhost:8080`
- **인증:** 로그인으로 받은 토큰을 `Authorization: Bearer {accessToken}` 헤더에 담아 보낸다.
- **날짜 형식:** ISO-8601, 시간대 없음 (KST 기준). 예: `2026-12-05T10:00:00`
- **권한 구분:** `/api/admin/**` 경로는 모두 `ADMIN` 전용이다.

---

## 설계 이유

**왜 관리자 API를 `/api/admin/**` 아래에 모으는가?**
- Spring Security 설정 한 줄(`.requestMatchers("/api/admin/**").hasRole("ADMIN")`)로 관리자 전용 기능 전체에 403을 적용할 수 있다.
- 컨트롤러마다 권한 체크를 붙이다 빠뜨리는 실수를 막는다.
- URL만 봐도 관리자 기능인지 알 수 있다.

**왜 예약 상태 변경을 행위별 URL(`/approve`, `/reject`, `/cancel` …)로 나누는가?**
- `PATCH /reservations/{id}`에 `{"status": "APPROVED"}`를 보내는 방식이면, 직원이 자기 예약을 직접 승인 상태로 바꾸는 요청도 같은 URL로 들어온다.
- 행위별로 나누면 URL마다 "누가 호출할 수 있는지"와 "어떤 상태에서만 가능한지"가 하나로 정해진다. 잘못된 전이를 막기 쉽다.
- 반려처럼 사유가 필요한 행위만 요청 본문을 받으면 된다.

**왜 내 예약 목록을 `/api/reservations/me`로 만드는가?**
- `?memberId=3`처럼 ID를 받으면 남의 ID를 넣어 남의 예약을 볼 수 있다(IDOR).
- `/me`는 토큰의 사용자만 기준으로 하므로 이런 공격이 원천적으로 불가능하다.

**왜 자원 비활성화가 `DELETE`인데 실제로는 지우지 않는가?**
- 사용자 입장에서는 "삭제" 행위이므로 HTTP 의미에 맞게 `DELETE`를 쓴다.
- 내부에서는 과거 예약 이력을 지키기 위해 `active = false`로만 바꾼다 (erd.md 참고).
- 돌려줄 내용이 없으므로 `204`로 응답한다.

**왜 상태 변경 응답에 `autoRejectedCount`를 넣는가?**
- 상태를 바꾸면 미래 예약이 자동 반려된다(requirements 5-6). 관리자가 몇 건이 영향을 받았는지 바로 알 수 있어야 한다.

**왜 목록 조회에 페이징이 없는가?**
- 페이징·필터는 권장 요구사항이다. 시간이 부족해 필수 기능만 구현하므로 지금은 배열 전체를 반환한다.
- 나중에 추가해도 `?page=0&size=10` 같은 쿼리 파라미터만 붙으므로 기존 URL은 바뀌지 않는다.

**왜 날짜를 시간대 없는 ISO-8601로 주고받는가?**
- 과제 가이드의 권장 형식(`2026-12-05T10:00:00`)이고, Spring의 `LocalDateTime`과 그대로 대응된다.
- 사내 시스템이라 모두 KST로 통일하므로 시간대 표기가 필요 없다.

---

## 상태 코드 설계 기준

| 코드 | 의미 | 언제 |
|---|---|---|
| `200 OK` | 성공 | 조회, 수정, 상태 변경 |
| `201 Created` | 생성 성공 | 회원가입, 자원 등록, 예약 신청 |
| `204 No Content` | 성공, 응답 본문 없음 | 자원 비활성화 |
| `400 Bad Request` | 요청 값 자체가 잘못됨 | 필수값 누락, 형식 오류, 과거 시각, `시작 >= 종료`, 4시간 초과, 반려 사유 누락 |
| `401 Unauthorized` | 누군지 모름 | 토큰 없음·만료·위조, 로그인 실패 |
| `403 Forbidden` | 누군지 알지만 권한 없음 | 직원이 `/api/admin/**` 호출, 타인 예약 조회·취소 |
| `404 Not Found` | 대상 없음 | 없는 ID, 비활성화된 자원 |
| `409 Conflict` | 요청은 맞지만 현재 상태와 충돌 | 이메일·관리 번호 중복, 시간 중복, 예약 불가 상태의 자원, 잘못된 상태 전이, 시작 후 취소, 하루 3건 초과 |

**왜 이렇게 나누는가?**
- **400과 409:** 요청만 보고 틀린 걸 알 수 있으면 `400`, DB를 조회해 봐야 알 수 있으면 `409`이다. 이 기준 하나면 새로운 오류가 생겨도 어느 쪽인지 바로 정할 수 있다.
- **401과 403:** `401`은 출입증이 없는 사람, `403`은 출입증은 있지만 그 방에 들어갈 권한이 없는 사람이다.
- **로그인 실패가 401인 이유:** "이메일이 없음"과 "비밀번호 틀림"을 구분해 알려주면, 어떤 이메일이 가입돼 있는지 알아낼 수 있다. 그래서 둘을 하나의 `LOGIN_FAILED`로 응답한다.
- **비활성화된 자원이 404인 이유:** 직원 입장에서는 없어진 자원이므로 "없음"으로 응답한다. 점검 중인 자원(존재하지만 지금 못 씀)은 `409`로 구분한다.

### 에러 응답 형식

**왜 `code`를 따로 두는가?**
- 같은 `409`라도 시간 중복인지, 하루 건수 초과인지 구분해야 원인을 알 수 있다.
- `message`는 사람이 읽는 문장이라 바뀔 수 있다. 프로그램이 판단할 때는 바뀌지 않는 `code`를 쓴다.

```json
{
  "status": 409,
  "code": "RESERVATION_TIME_OVERLAP",
  "message": "해당 시간에 이미 예약이 있습니다."
}
```

| code | 상태 | 상황 |
|---|---|---|
| `INVALID_INPUT` | 400 | 필수값 누락, 형식 오류 |
| `INVALID_RESERVATION_TIME` | 400 | 과거 시각, `시작 >= 종료`, 4시간 초과 |
| `UNAUTHORIZED` | 401 | 토큰 없음·만료·위조 |
| `LOGIN_FAILED` | 401 | 이메일 또는 비밀번호 불일치 |
| `FORBIDDEN` | 403 | 권한 부족, 타인 예약 접근 |
| `MEMBER_NOT_FOUND` | 404 | 회원 없음 |
| `RESOURCE_NOT_FOUND` | 404 | 자원 없음 또는 비활성화 |
| `RESERVATION_NOT_FOUND` | 404 | 예약 없음 |
| `DUPLICATE_EMAIL` | 409 | 이메일 중복 |
| `DUPLICATE_SERIAL_NUMBER` | 409 | 관리 번호 중복 |
| `RESOURCE_NOT_AVAILABLE` | 409 | 점검 중·사용 불가 자원에 예약 |
| `RESERVATION_TIME_OVERLAP` | 409 | 시간 중복 |
| `DAILY_LIMIT_EXCEEDED` | 409 | 하루 3건 초과 |
| `INVALID_STATUS_TRANSITION` | 409 | 허용되지 않은 상태 전이, 시작 후 취소 |

---

## API 목록

| 기능 | 메서드 | URL | 권한 | 성공 |
|---|---|---|---|---|
| 회원가입 | POST | `/api/auth/signup` | 누구나 | 201 |
| 로그인 | POST | `/api/auth/login` | 누구나 | 200 |
| 자원 목록 조회 | GET | `/api/resources` | 로그인 | 200 |
| 자원 상세 조회 | GET | `/api/resources/{id}` | 로그인 | 200 |
| 자원 등록 | POST | `/api/admin/resources` | ADMIN | 201 |
| 자원 수정 | PUT | `/api/admin/resources/{id}` | ADMIN | 200 |
| 자원 상태 변경 | PATCH | `/api/admin/resources/{id}/status` | ADMIN | 200 |
| 자원 비활성화 | DELETE | `/api/admin/resources/{id}` | ADMIN | 204 |
| 예약 신청 | POST | `/api/reservations` | 로그인 | 201 |
| 내 예약 목록 | GET | `/api/reservations/me` | 로그인 | 200 |
| 예약 상세 | GET | `/api/reservations/{id}` | 본인 / ADMIN | 200 |
| 예약 취소 | PATCH | `/api/reservations/{id}/cancel` | 본인 | 200 |
| 전체 예약 조회 | GET | `/api/admin/reservations` | ADMIN | 200 |
| 예약 승인 | PATCH | `/api/admin/reservations/{id}/approve` | ADMIN | 200 |
| 예약 반려 | PATCH | `/api/admin/reservations/{id}/reject` | ADMIN | 200 |
| 반납 확인 | PATCH | `/api/admin/reservations/{id}/complete` | ADMIN | 200 |
| 노쇼 처리 | PATCH | `/api/admin/reservations/{id}/no-show` | ADMIN | 200 |

---

## 1. 인증

### 회원가입 `POST /api/auth/signup`

요청:
```json
{
  "email": "user3@company.com",
  "password": "password123",
  "name": "홍길동"
}
```

응답 `201`:
```json
{
  "id": 4,
  "email": "user3@company.com",
  "name": "홍길동",
  "role": "USER"
}
```

- 요청에 `role`이 있어도 무시하고 항상 `USER`로 가입한다.
- 실패: `400` 필수값 누락, `409` 이메일 중복

### 로그인 `POST /api/auth/login`

요청:
```json
{
  "email": "admin@company.com",
  "password": "admin1234"
}
```

응답 `200`:
```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresIn": 3600
}
```

- 실패: `401` 이메일 또는 비밀번호 불일치

---

## 2. 자원

### 자원 목록 조회 `GET /api/resources`

- 비활성화된 자원(`active = false`)은 제외한다.
- 점검 중·사용 불가 자원도 목록에 나오며, `status`로 안내한다.

응답 `200`:
```json
[
  {
    "id": 1,
    "name": "대회의실 A",
    "type": "MEETING_ROOM",
    "location": "3층 301호",
    "status": "AVAILABLE"
  },
  {
    "id": 5,
    "name": "빔프로젝터-01",
    "type": "EQUIPMENT",
    "location": "2층 비품실",
    "status": "UNAVAILABLE"
  }
]
```

### 자원 상세 조회 `GET /api/resources/{id}`

응답 `200` (회의실):
```json
{
  "id": 1,
  "name": "대회의실 A",
  "type": "MEETING_ROOM",
  "description": "10인용 회의실",
  "location": "3층 301호",
  "status": "AVAILABLE",
  "capacity": 10,
  "amenities": "화이트보드,대형 모니터"
}
```

응답 `200` (장비):
```json
{
  "id": 4,
  "name": "노트북-01",
  "type": "EQUIPMENT",
  "description": "개발용 노트북",
  "location": "2층 비품실",
  "status": "AVAILABLE",
  "category": "노트북",
  "modelName": "MacBook Pro 14",
  "serialNumber": "NB-2026-001"
}
```

- 실패: `404` 없거나 비활성화된 자원

### 자원 등록 `POST /api/admin/resources`

요청 (회의실):
```json
{
  "name": "소회의실 B",
  "type": "MEETING_ROOM",
  "description": "4인용 회의실",
  "location": "3층 305호",
  "capacity": 4,
  "amenities": "화이트보드"
}
```

요청 (장비):
```json
{
  "name": "노트북-03",
  "type": "EQUIPMENT",
  "description": "개발용 노트북",
  "location": "2층 비품실",
  "category": "노트북",
  "modelName": "MacBook Pro 14",
  "serialNumber": "NB-2026-003"
}
```

응답 `201`: 자원 상세 조회와 같은 형식. 등록 직후 `status`는 `AVAILABLE`이다.

- 실패: `400` 필수값 누락·유형별 필수값 누락·수용 인원 1 미만, `403` 직원이 호출, `409` 관리 번호 중복

### 자원 수정 `PUT /api/admin/resources/{id}`

- 요청: 자원 등록과 같은 형식이다. 단, `type`은 변경할 수 없다.
- 응답 `200`: 자원 상세 조회와 같은 형식
- 실패: `400`, `403`, `404`, `409` 관리 번호 중복

### 자원 상태 변경 `PATCH /api/admin/resources/{id}/status`

요청:
```json
{
  "status": "MAINTENANCE"
}
```

응답 `200`:
```json
{
  "id": 1,
  "status": "MAINTENANCE",
  "autoRejectedCount": 2
}
```

- `MAINTENANCE`·`UNAVAILABLE`로 바꾸면, 아직 시작하지 않은 `PENDING`·`APPROVED` 예약을 자동 반려한다. `autoRejectedCount`는 자동 반려된 예약 수다.
- 실패: `400` 정의되지 않은 상태값, `403`, `404`

### 자원 비활성화 `DELETE /api/admin/resources/{id}`

- 응답 `204`
- 실제로 행을 지우지 않고 `active = false`로 바꾼다. 아직 시작하지 않은 예약은 자동 반려한다.
- 실패: `403`, `404`

---

## 3. 예약

### 예약 신청 `POST /api/reservations`

요청:
```json
{
  "resourceId": 1,
  "startAt": "2026-12-05T10:00:00",
  "endAt": "2026-12-05T11:00:00",
  "purpose": "주간 회의"
}
```

응답 `201`:
```json
{
  "id": 10,
  "resourceId": 1,
  "resourceName": "대회의실 A",
  "memberName": "홍길동",
  "startAt": "2026-12-05T10:00:00",
  "endAt": "2026-12-05T11:00:00",
  "purpose": "주간 회의",
  "status": "PENDING",
  "rejectReason": null
}
```

검증 순서:

| 순서 | 검증 | 실패 |
|:---:|---|---|
| 1 | 필수값 | `400 INVALID_INPUT` |
| 2 | 과거 시각, `시작 >= 종료`, 4시간 초과 | `400 INVALID_RESERVATION_TIME` |
| 3 | 자원 존재·활성 | `404 RESOURCE_NOT_FOUND` |
| 4 | 자원 상태 `AVAILABLE` | `409 RESOURCE_NOT_AVAILABLE` |
| 5 | 시간 중복 (`PENDING`·`APPROVED`와 비교) | `409 RESERVATION_TIME_OVERLAP` |
| 6 | 하루 3건 | `409 DAILY_LIMIT_EXCEEDED` |

**왜 이 순서로 검증하는가?**
- DB 조회 없이 끝나는 검사(1, 2)를 먼저 해서, 잘못된 요청은 DB에 가기 전에 빨리 걸러낸다.
- 자원이 있는지(3)를 먼저 봐야 자원 상태(4)를 볼 수 있다.
- 시간 중복(5)은 예약 테이블을 조회하는 가장 비싼 검사이므로 뒤에 둔다.
- 순서를 고정해야 같은 요청에 항상 같은 오류가 나온다.

### 내 예약 목록 `GET /api/reservations/me`

- 응답 `200`: 예약 신청 응답 형식의 배열. 로그인한 사용자의 예약만 반환한다.

### 예약 상세 `GET /api/reservations/{id}`

- 응답 `200`: 예약 신청 응답과 같은 형식. 반려된 경우 `rejectReason`이 들어 있다.
- 실패: `403` 직원이 타인 예약 조회, `404`

### 예약 취소 `PATCH /api/reservations/{id}/cancel`

- 응답 `200`: `status`가 `CANCELED`인 예약
- 실패: `403` 타인 예약, `404`, `409` 이미 끝난 예약·시작 시각 이후

---

## 4. 관리자 예약 처리

### 전체 예약 조회 `GET /api/admin/reservations`

- 응답 `200`: 모든 회원의 예약 배열

### 예약 승인 `PATCH /api/admin/reservations/{id}/approve`

- 응답 `200`: `status`가 `APPROVED`인 예약
- 실패: `403`, `404`, `409` `PENDING`이 아님

### 예약 반려 `PATCH /api/admin/reservations/{id}/reject`

요청:
```json
{
  "reason": "해당 시간 임원 회의 우선 배정"
}
```

- 응답 `200`: `status`가 `REJECTED`, `rejectReason`이 채워진 예약
- 실패: `400` 사유 누락·공백, `403`, `404`, `409` `PENDING`이 아님

### 반납 확인 `PATCH /api/admin/reservations/{id}/complete`

- 응답 `200`: `status`가 `COMPLETED`인 예약
- 실패: `403`, `404`, `409` `APPROVED`가 아님

### 노쇼 처리 `PATCH /api/admin/reservations/{id}/no-show`

- 응답 `200`: `status`가 `NO_SHOW`인 예약
- 실패: `403`, `404`, `409` `APPROVED`가 아님