# ERD

## 다이어그램

```mermaid
erDiagram
    members ||--o{ reservations : "신청"
    resources ||--o{ reservations : "예약됨"

    members {
        BIGINT id PK
        VARCHAR email UK "로그인 ID"
        VARCHAR password "BCrypt 해시"
        VARCHAR name
        VARCHAR role "USER / ADMIN"
        DATETIME created_at
    }

    resources {
        BIGINT id PK
        VARCHAR name
        VARCHAR type "MEETING_ROOM / EQUIPMENT"
        VARCHAR description
        VARCHAR location
        VARCHAR status "AVAILABLE / MAINTENANCE / UNAVAILABLE"
        BOOLEAN active "false = 비활성화(소프트 삭제)"
        INT capacity "회의실 전용"
        VARCHAR amenities "회의실 전용"
        VARCHAR category "장비 전용"
        VARCHAR model_name "장비 전용"
        VARCHAR serial_number UK "장비 전용"
        DATETIME created_at
        DATETIME updated_at
    }

    reservations {
        BIGINT id PK
        BIGINT member_id FK
        BIGINT resource_id FK
        DATETIME start_at
        DATETIME end_at
        VARCHAR purpose
        VARCHAR status "PENDING / APPROVED / REJECTED / CANCELED / COMPLETED / NO_SHOW"
        VARCHAR reject_reason "반려 시 필수"
        DATETIME created_at
        DATETIME updated_at
    }
```

---

## 테이블 상세

### members (회원)

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| id | BIGINT | PK, AUTO_INCREMENT | |
| email | VARCHAR(100) | NOT NULL, UNIQUE | 로그인 ID, 중복 가입 차단 |
| password | VARCHAR(255) | NOT NULL | BCrypt 해시 |
| name | VARCHAR(50) | NOT NULL | |
| role | VARCHAR(20) | NOT NULL | `USER` / `ADMIN` |
| created_at | DATETIME | NOT NULL | |

### resources (공유 자원)

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| id | BIGINT | PK, AUTO_INCREMENT | |
| name | VARCHAR(100) | NOT NULL | 자원명 (예: `대회의실 A`, `노트북-01`) |
| type | VARCHAR(20) | NOT NULL | `MEETING_ROOM` / `EQUIPMENT` |
| description | VARCHAR(500) | NULL | 상세 설명 |
| location | VARCHAR(100) | NOT NULL | 보유 위치 (층/호실) |
| status | VARCHAR(20) | NOT NULL | `AVAILABLE` / `MAINTENANCE` / `UNAVAILABLE` |
| active | BOOLEAN | NOT NULL, DEFAULT TRUE | `false`면 비활성화 (소프트 삭제) |
| capacity | INT | NULL | 회의실: 수용 인원 (1 이상) |
| amenities | VARCHAR(255) | NULL | 회의실: 구비 비품 (예: `화이트보드,대형 모니터`) |
| category | VARCHAR(50) | NULL | 장비: 분류 (예: `노트북`) |
| model_name | VARCHAR(100) | NULL | 장비: 모델명 |
| serial_number | VARCHAR(100) | NULL, UNIQUE | 장비: 관리 번호 |
| created_at | DATETIME | NOT NULL | |
| updated_at | DATETIME | NOT NULL | |

- 회의실이면 `capacity` 필수, 장비이면 `category`, `serial_number` 필수다. 이 검증은 애플리케이션에서 한다.

### reservations (예약)

| 컬럼 | 타입 | 제약 | 설명 |
|---|---|---|---|
| id | BIGINT | PK, AUTO_INCREMENT | |
| member_id | BIGINT | NOT NULL, FK → members.id | 예약자 |
| resource_id | BIGINT | NOT NULL, FK → resources.id | 예약 자원 |
| start_at | DATETIME | NOT NULL | 사용 시작 일시 |
| end_at | DATETIME | NOT NULL | 사용 종료 일시 |
| purpose | VARCHAR(255) | NOT NULL | 사용 목적 |
| status | VARCHAR(20) | NOT NULL | `PENDING` / `APPROVED` / `REJECTED` / `CANCELED` / `COMPLETED` / `NO_SHOW` |
| reject_reason | VARCHAR(255) | NULL | 반려 사유 (`REJECTED`일 때 필수) |
| created_at | DATETIME | NOT NULL | |
| updated_at | DATETIME | NOT NULL | |

**인덱스**

| 인덱스 | 컬럼 | 용도 |
|---|---|---|
| idx_reservation_resource_time | (resource_id, start_at) | 같은 자원의 시간 중복 검사 |
| idx_reservation_member_time | (member_id, start_at) | 1인 하루 예약 건수 검사, 내 예약 목록 |

---

## 설계 이유

### 테이블 구성

**왜 테이블이 3개뿐인가?**
- 필수 기능은 "누가(members) 무엇을(resources) 언제(reservations) 쓰는가"로 전부 표현된다.
- 시간이 부족해 필수 기능만 구현하므로, 이력 테이블·즐겨찾기 같은 선택 기능용 테이블은 만들지 않는다.

**왜 회의실과 장비를 한 테이블(resources)에 두는가?**
- 예약은 회의실이든 장비든 똑같이 `resource_id` 하나만 가리키면 된다. 테이블을 나누면 예약이 어느 테이블을 가리키는지 구분해야 한다.
- 시간 중복 검사가 `resource_id` 하나로 끝난다.
- 상속 구조(테이블 분리)는 JPA 설정과 시드 데이터 작성이 번거롭다.
- 대신 회의실 전용·장비 전용 컬럼은 NULL을 허용한다. 유형별 필수값은 애플리케이션에서 검증한다.

### members

**왜 `email`에 UNIQUE를 거는가?**
- 요구사항의 "중복 가입 차단"을 애플리케이션 검사만으로 하면, 동시에 같은 이메일로 가입할 때 둘 다 통과할 수 있다. DB 제약이 최종 방어선이다.

**왜 역할 이름이 `USER`인가?**
- 과제 체크리스트 이슈의 표기(`USER/ADMIN`)와 맞춘다. 문서와 이슈의 용어가 같아야 헷갈리지 않는다.

**왜 `password`가 VARCHAR(255)인가?**
- BCrypt 해시는 60자지만, 나중에 다른 해시 알고리즘으로 바꿔도 길이 걱정이 없도록 여유를 둔다.

### resources

**왜 삭제 대신 `active` 컬럼을 쓰는가?**
- 행을 실제로 지우면 그 자원을 가리키던 과거 예약의 `resource_id`가 깨진다. 요구사항의 "과거 예약 이력이 깨지면 안 된다"를 지키기 위해서다.

**왜 `status`와 `active`를 따로 두는가?**
- `status`는 "지금 쓸 수 있는가"(점검 중은 잠깐 문 닫은 가게)이고, `active`는 "관리 대상인가"(폐업한 가게)이다. 점검 중인 자원은 목록에 보여야 하고, 비활성 자원은 숨겨야 하므로 성격이 다르다.

**왜 `serial_number`에 UNIQUE를 거는가?**
- 장비 한 대 = 자원 하나로 관리하기로 했으므로(requirements 5-3), 관리 번호가 장비를 구분하는 기준이다.
- MySQL의 UNIQUE는 NULL을 여러 개 허용하므로, 회의실 행에 NULL이 들어가도 충돌하지 않는다.

**왜 `amenities`를 별도 테이블이 아니라 문자열로 두는가?**
- 비품은 보여주기만 하고, 비품으로 검색하는 기능은 필수 범위에 없다. 별도 테이블은 필요해질 때 만든다.

### reservations

**왜 `reject_reason`을 예약 테이블에 두는가?**
- 반려는 예약 하나당 최대 한 번이고 이후 상태가 바뀌지 않는다. 그래서 별도 테이블 없이 컬럼 하나로 충분하다.
- 직원이 예약 상세에서 사유를 바로 볼 수 있다.

**왜 이 두 인덱스를 두는가?**
- `(resource_id, start_at)`: 예약 신청마다 "같은 자원의 겹치는 예약"을 찾으므로 가장 자주 쓰는 조회다.
- `(member_id, start_at)`: 하루 3건 제한 검사와 내 예약 목록에 쓰인다.

### 공통

**왜 enum을 문자열(VARCHAR)로 저장하는가?**
- 숫자(순서)로 저장하면 enum 순서를 바꿀 때 기존 데이터의 의미가 바뀐다. 예를 들어 0이 `PENDING`이었다가 `APPROVED`가 되는 식이다.
- DB를 직접 열어 봐도 값을 바로 읽을 수 있다. JPA에서는 `@Enumerated(EnumType.STRING)`을 사용한다.

**왜 시간을 KST 기준 `DATETIME`으로 저장하는가?**
- Docker 컨테이너의 기본 시간대는 UTC라서, 그대로 두면 "과거 시각 예약 차단"이 9시간 어긋난다.
- 그래서 app·mysql 컨테이너 모두 `TZ=Asia/Seoul`로 맞추고, 사내 시스템이라 시간대 정보 없이 KST로 통일한다.