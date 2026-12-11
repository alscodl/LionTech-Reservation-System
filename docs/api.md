# API 명세

> 실제 동작 기준 명세입니다. 실행 중에는 Swagger UI(`http://localhost:8080/swagger-ui.html`)에서 바로 호출해 볼 수 있습니다.

## 공통

- **Base URL**
    - 화면(nginx 경유): `http://localhost:3000/api/...`
    - API 직접: `http://localhost:8080/api/...`
- **인증:** 로그인으로 받은 토큰을 `Authorization: Bearer {accessToken}` 헤더에 담아 보낸다. (Swagger는 Authorize에 토큰만 입력)
- **날짜 형식:** ISO-8601, 시간대 표시 없는 한국 시간. 예: `2026-12-11T10:00:00` (`Z`를 붙이면 UTC가 아니라 숫자 그대로 한국 시간으로 해석됨)
- **권한:** `/api/auth/**`는 누구나, `/api/admin/**`는 `ADMIN`만, 나머지는 로그인한 사용자
- **페이징:** 목록 API는 `page`(0부터), `size`, `sort`(예: `startAt,desc`) 쿼리 파라미터를 받고 아래 형식으로 응답한다.

```json
{
  "content": [ ... ],
  "page": 0,
  "size": 10,
  "totalElements": 23,
  "totalPages": 3,
  "last": false
}
```

---

## 상태 코드 설계 기준

| 코드 | 의미 | 언제 |
|---|---|---|
| `200 OK` | 성공 | 조회, 수정, 상태 변경 |
| `201 Created` | 생성 성공 | 회원가입, 자원 등록, 예약 신청 |
| `204 No Content` | 성공, 본문 없음 | 자원 비활성화 |
| `400 Bad Request` | 요청 값 자체가 잘못됨 | 필수값 누락, 형식 오류, 과거 시각, `시작 >= 종료`, 4시간 초과, 반려 사유 누락, 없는 enum 값, 경로 값 타입 오류 |
| `401 Unauthorized` | 누군지 모름 | 토큰 없음·만료·위조, 로그인 실패 |
| `403 Forbidden` | 누군지 알지만 권한 없음 | 직원이 `/api/admin/**` 호출, 타인 예약 조회·취소 |
| `404 Not Found` | 대상 없음 | 없는 ID, 비활성화된 자원, 없는 API 주소 |
| `405 Method Not Allowed` | 지원하지 않는 메서드 | GET만 있는 주소에 DELETE 등 |
| `409 Conflict` | 요청은 맞지만 현재 상태와 충돌 | 이메일·관리 번호 중복, 시간 중복, 예약 불가 자원, 잘못된 상태 전이, 시작 후 취소, 하루 3건 초과 |

**왜 이렇게 나누는가?**
- **400과 409:** 요청만 보고 틀린 걸 알 수 있으면 `400`, DB를 조회해 봐야 알 수 있으면 `409`.
- **401과 403:** `401`은 출입증이 없는 사람, `403`은 출입증은 있지만 그 방에 들어갈 권한이 없는 사람.
- **로그인 실패가 하나의 401인 이유:** "이메일 없음"과 "비밀번호 틀림"을 구분해 알려 주면 가입된 이메일을 알아낼 수 있어서 `LOGIN_FAILED` 하나로 응답한다.
- **비활성화된 자원이 404인 이유:** 직원 입장에서는 없어진 자원. 점검 중인 자원(존재하지만 지금 못 씀)은 `409`로 구분한다.

### 에러 응답 형식

모든 오류(Security 단계의 401·403 포함)는 같은 형식으로 응답한다.

```json
{ "status": 409, "code": "RESERVATION_TIME_OVERLAP", "message": "해당 시간에 이미 예약이 있습니다." }
```

| code | 상태 | 상황 |
|---|---|---|
| `INVALID_INPUT` | 400 | 필수값 누락, 형식 오류, 없는 enum 값, 경로·쿼리 값 타입 오류, 유형별 필수값 누락 |
| `INVALID_RESERVATION_TIME` | 400 | 과거 시각, `시작 >= 종료`, 4시간 초과 |
| `UNAUTHORIZED` | 401 | 토큰 없음·만료·위조 |
| `LOGIN_FAILED` | 401 | 이메일 또는 비밀번호 불일치 |
| `FORBIDDEN` | 403 | 권한 부족, 타인 예약 접근 |
| `MEMBER_NOT_FOUND` | 404 | 회원 없음 |
| `RESOURCE_NOT_FOUND` | 404 | 자원 없음 또는 비활성화 |
| `RESERVATION_NOT_FOUND` | 404 | 예약 없음 |
| `API_NOT_FOUND` | 404 | 없는 API 주소 |
| `METHOD_NOT_ALLOWED` | 405 | 지원하지 않는 HTTP 메서드 |
| `DUPLICATE_EMAIL` | 409 | 이메일 중복 |
| `DUPLICATE_SERIAL_NUMBER` | 409 | 관리 번호 중복 |
| `RESOURCE_NOT_AVAILABLE` | 409 | 점검 중·사용 불가 자원에 예약 |
| `RESERVATION_TIME_OVERLAP` | 409 | 시간 중복 |
| `DAILY_LIMIT_EXCEEDED` | 409 | 하루 3건 초과 |
| `INVALID_STATUS_TRANSITION` | 409 | 허용되지 않은 상태 전이, 시작 후 취소 |
| `DATA_CONFLICT` | 409 | DB 제약 위반 (동시 가입 등) |
| `INTERNAL_ERROR` | 500 | 예상하지 못한 서버 오류 |

---

## API 목록

| 기능 | 메서드 | URL | 권한 | 성공 |
|---|---|---|---|---|
| 회원가입 | POST | `/api/auth/signup` | 누구나 | 201 |
| 로그인 | POST | `/api/auth/login` | 누구나 | 200 |
| 자원 검색·목록 | GET | `/api/resources` | 로그인 | 200 |
| 자원 상세 | GET | `/api/resources/{id}` | 로그인 | 200 |
| 자원 등록 | POST | `/api/admin/resources` | ADMIN | 201 |
| 자원 수정 | PUT | `/api/admin/resources/{id}` | ADMIN | 200 |
| 자원 상태 변경 | PATCH | `/api/admin/resources/{id}/status` | ADMIN | 200 |
| 자원 비활성화 | DELETE | `/api/admin/resources/{id}` | ADMIN | 204 |
| 예약 신청 | POST | `/api/reservations` | 로그인 | 201 |
| 내 예약 검색·목록 | GET | `/api/reservations/me` | 로그인 | 200 |
| 예약 상세 | GET | `/api/reservations/{id}` | 본인 / ADMIN | 200 |
| 예약 취소 | PATCH | `/api/reservations/{id}/cancel` | 본인 | 200 |
| 전체 예약 검색·목록 | GET | `/api/admin/reservations` | ADMIN | 200 |
| 예약 승인 | PATCH | `/api/admin/reservations/{id}/approve` | ADMIN | 200 |
| 예약 반려 | PATCH | `/api/admin/reservations/{id}/reject` | ADMIN | 200 |
| 반납 확인 | PATCH | `/api/admin/reservations/{id}/complete` | ADMIN | 200 |
| 노쇼 처리 | PATCH | `/api/admin/reservations/{id}/no-show` | ADMIN | 200 |

---

## 1. 인증

### 회원가입 `POST /api/auth/signup`

요청:
```json
{ "email": "user3@company.com", "password": "password123", "name": "홍길동" }
```

응답 `201`:
```json
{ "id": 4, "email": "user3@company.com", "name": "홍길동", "role": "USER" }
```

- 요청에 `role`이 있어도 무시하고 항상 `USER`로 가입한다.
- 비밀번호는 8자 이상.
- 실패: `400` 필수값 누락·형식 오류, `409 DUPLICATE_EMAIL`

### 로그인 `POST /api/auth/login`

요청:
```json
{ "email": "admin@company.com", "password": "admin1234" }
```

응답 `200`:
```json
{ "accessToken": "eyJhbGciOiJIUzI1NiJ9...", "tokenType": "Bearer", "expiresIn": 3600 }
```

- 토큰 payload: `sub`(회원 ID), `role`(`USER`/`ADMIN`), 만료 1시간
- 실패: `401 LOGIN_FAILED`

---

## 2. 자원

### 자원 검색·목록 `GET /api/resources`

활성 자원만 조회한다. 점검 중·사용 불가 자원도 목록에 나오며 `status`로 안내한다.

| 쿼리 | 설명 |
|---|---|
| `type` | `MEETING_ROOM` / `EQUIPMENT` (비우면 전체) |
| `status` | `AVAILABLE` / `MAINTENANCE` / `UNAVAILABLE` (비우면 전체) |
| `minCapacity` | 최소 수용 인원 (회의실, 이상) |
| `keyword` | 이름 또는 위치 부분 일치 |
| `page`, `size`, `sort` | 기본 `size=10`, `sort=id` |

예: `GET /api/resources?type=MEETING_ROOM&minCapacity=8&page=0&size=10`

응답 `200`: `PageResponse<자원>`. `content`의 각 항목은 자원 상세와 같은 형식.

### 자원 상세 `GET /api/resources/{id}`

응답 `200` (회의실):
```json
{
  "id": 1, "name": "소회의실 A", "type": "MEETING_ROOM",
  "description": "4인용 소회의실", "location": "3층 301호", "status": "AVAILABLE",
  "capacity": 4, "amenities": "화이트보드",
  "category": null, "modelName": null, "serialNumber": null
}
```

응답 `200` (장비):
```json
{
  "id": 7, "name": "노트북-01", "type": "EQUIPMENT",
  "description": "노트북 (공용)", "location": "2층 비품실", "status": "AVAILABLE",
  "capacity": null, "amenities": null,
  "category": "노트북", "modelName": "MacBook Pro 14", "serialNumber": "NB-001"
}
```

- 실패: `404 RESOURCE_NOT_FOUND` (없거나 비활성화)

### 자원 등록 `POST /api/admin/resources`

요청 (회의실):
```json
{ "name": "소회의실 C", "type": "MEETING_ROOM", "description": "4인용", "location": "3층 303호", "capacity": 4, "amenities": "화이트보드" }
```

요청 (장비):
```json
{ "name": "노트북-03", "type": "EQUIPMENT", "location": "2층 비품실", "category": "노트북", "modelName": "MacBook Pro 14", "serialNumber": "NB-003" }
```

- 응답 `201`: 자원 상세 형식. 등록 직후 `status`는 `AVAILABLE`.
- 회의실은 `capacity`(1 이상) 필수, 장비는 `category`·`serialNumber` 필수
- 실패: `400` 필수값·유형별 필수값 누락, 수용 인원 1 미만 / `403` / `409 DUPLICATE_SERIAL_NUMBER`

### 자원 수정 `PUT /api/admin/resources/{id}`

- 요청: 등록과 같은 형식. 단, `type`은 변경할 수 없다(요청 값 무시, 기존 유형 기준으로 검증).
- 응답 `200`: 자원 상세 형식
- 실패: `400`, `403`, `404`, `409 DUPLICATE_SERIAL_NUMBER` (자기 자신은 중복 검사에서 제외)

### 자원 상태 변경 `PATCH /api/admin/resources/{id}/status`

요청:
```json
{ "status": "MAINTENANCE" }
```

- 응답 `200`: 자원 상세 형식
- `MAINTENANCE`·`UNAVAILABLE`로 바꾸면 아직 시작하지 않은 `PENDING`·`APPROVED` 예약을 사유와 함께 자동 반려한다. (이용 중인 예약은 유지, `AVAILABLE`로 되돌려도 반려된 예약은 복구하지 않음)
- 실패: `400` 없는 상태값, `403`, `404`

### 자원 비활성화 `DELETE /api/admin/resources/{id}`

- 응답 `204`
- 행을 지우지 않고 `active = false`로 바꾼다(소프트 삭제). 과거 예약 이력은 유지되고, 아직 시작하지 않은 예약은 자동 반려한다.
- 실패: `403`, `404`

---

## 3. 예약

### 예약 신청 `POST /api/reservations`

요청:
```json
{ "resourceId": 1, "startAt": "2026-12-11T10:00:00", "endAt": "2026-12-11T11:00:00", "purpose": "주간 회의" }
```

응답 `201`:
```json
{
  "id": 10, "resourceId": 1, "resourceName": "소회의실 A",
  "memberId": 2, "memberName": "직원1",
  "startAt": "2026-12-11T10:00:00", "endAt": "2026-12-11T11:00:00",
  "purpose": "주간 회의", "status": "PENDING", "rejectReason": null
}
```

- 신청자는 요청 본문이 아니라 JWT에서 가져온다.
- 신청 직후 상태는 항상 `PENDING`.

검증 순서:

| 순서 | 검증 | 실패 |
|:---:|---|---|
| 1 | 필수값 | `400 INVALID_INPUT` |
| 2 | 과거 시각, `시작 >= 종료`, 4시간 초과 | `400 INVALID_RESERVATION_TIME` |
| 3 | 자원 존재·활성 (이때 자원 행을 잠가 동시 신청을 직렬화) | `404 RESOURCE_NOT_FOUND` |
| 4 | 자원 상태 `AVAILABLE` | `409 RESOURCE_NOT_AVAILABLE` |
| 5 | 시간 중복: `기존.시작 < 새.종료 AND 기존.종료 > 새.시작` (`PENDING`·`APPROVED`만 비교, 연속 예약 허용) | `409 RESERVATION_TIME_OVERLAP` |
| 6 | 같은 날(시작일 기준) 유효 예약 3건 이하 | `409 DAILY_LIMIT_EXCEEDED` |

### 내 예약 검색·목록 `GET /api/reservations/me`

| 쿼리 | 설명 |
|---|---|
| `status` | 예약 상태 (비우면 전체) |
| `resourceId` | 자원 ID |
| `from`, `to` | 예약 시작 일시 `from` 이상 ~ `to` 미만 (from >= to면 400) |
| `page`, `size`, `sort` | 기본 `size=10`, `sort=startAt,desc` |

- 응답 `200`: `PageResponse<예약>`. 로그인한 회원의 예약만 반환한다.

### 예약 상세 `GET /api/reservations/{id}`

- 응답 `200`: 예약 신청 응답과 같은 형식. 반려된 경우 `rejectReason`이 들어 있다.
- 실패: `403` 직원이 타인 예약 조회 (관리자는 조회 가능), `404`

### 예약 취소 `PATCH /api/reservations/{id}/cancel`

- 응답 `200`: `status`가 `CANCELED`인 예약
- 실패: `403` 타인 예약 (관리자도 타인 예약은 취소 불가), `404`, `409` 이미 끝난 예약·이용 시작 이후

---

## 4. 관리자 예약 처리

### 전체 예약 검색·목록 `GET /api/admin/reservations`

- 쿼리: 내 예약 검색과 같음 (`status`, `resourceId`, `from`, `to`, `page`, `size`, `sort`)
- 응답 `200`: `PageResponse<예약>`
- 대시보드 용도: 승인 대기 `?status=PENDING`, 오늘의 예약 `?from=오늘0시&to=내일0시`

### 상태 처리

| API | 전이 | 실패 |
|---|---|---|
| `PATCH /{id}/approve` | `PENDING` → `APPROVED` | `409` 승인 대기가 아님 |
| `PATCH /{id}/reject` 본문 `{ "reason": "..." }` | `PENDING` → `REJECTED` (사유 저장) | `400` 사유 누락, `409` 승인 대기가 아님 |
| `PATCH /{id}/complete` | `APPROVED` → `COMPLETED` | `409` 예약 확정이 아님 |
| `PATCH /{id}/no-show` | `APPROVED` → `NO_SHOW` | `409` 예약 확정이 아님 |

- 공통 응답 `200`: 바뀐 예약 (예약 신청 응답 형식)
- 공통 실패: `403` 직원이 호출, `404` 없는 예약
- 위 표와 예약 취소 외의 전이는 모두 `409 INVALID_STATUS_TRANSITION` (예: 취소된 예약 승인, 반납 완료된 예약 취소)