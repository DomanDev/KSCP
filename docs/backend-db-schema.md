##### DB 구조를 처음 보는 팀원은 먼저 0번 빠른 이해용 DB 흐름을 읽고,

##### 그 다음 5번 Relationship Summary와 6번 Mermaid ERD를 확인한 뒤,

필요할 때 4번 Table Details를 참고하면 됩니다.

Backend DB Schema
---

이 문서는 현재 backend MVP에서 사용하는 실제 SQLAlchemy 모델과 Alembic 마이그레이션 기준의 DB 스키마를 정리합니다.
테이블 이름, 컬럼 이름, 상태 값, 마이그레이션 파일명은 코드 기준 English 식별자를 그대로 사용합니다.

## 0\. 빠른 이해용 DB 흐름

이 문서는 각 테이블의 컬럼과 제약조건을 자세히 정리한 스키마 참고 문서입니다.  
처음 읽을 때는 아래 흐름을 먼저 이해한 뒤, 이후의 테이블 Details를 보면 훨씬 읽기 쉽습니다.

### 0.1 전체 흐름 한 줄 요약

```text
사용자 계정
→ 설문 제출
→ AI 원본 생성
→ 관리자 검토/수정
→ 관리자 승인
→ 사용자 최종 결과 조회
→ 감사 로그와 알림 기록
```

### 0.2 테이블별 역할을 쉬운 말로 보기

|순서|테이블|쉽게 말하면|핵심 역할|
|-|-|-|-|
|1|`users`|사용자 계정|로그인, 권한(`USER`/`ADMIN`), 활성 상태를 관리합니다.|
|2|`surveys`|설문지|현재 사용할 설문 제목, 설명, 버전, 활성 여부를 관리합니다.|
|3|`survey\_questions`|설문 문항|설문에 포함된 질문과 입력 타입을 정의합니다.|
|4|`survey\_responses`|사용자가 제출한 설문 답변|사용자의 실제 답변(`answers`)을 저장합니다. 민감정보로 취급합니다.|
|5|`ai\_reports`|AI가 만든 원본 초안|설문 답변을 바탕으로 생성된 AI 원본 결과를 저장합니다. 사용자에게 직접 공개하지 않습니다.|
|6|`report\_revisions`|관리자가 검토한 결과|관리자가 AI 원본을 보고 수정/검토/승인한 결과를 저장합니다. `APPROVED` 상태만 사용자에게 공개됩니다.|
|7|`audit\_logs`|주요 행동 기록|누가 어떤 중요한 작업을 했는지 기록합니다. 민감한 답변/결과 본문은 저장하지 않습니다.|
|8|`notifications`|결과 준비 알림 상태|승인된 결과가 준비되었음을 알리는 알림 상태를 관리합니다. 결과 본문은 저장하지 않습니다.|

### 0.3 실제 사용자 흐름과 DB 저장 위치

1. 사용자가 회원가입/로그인을 하면 계정 정보가 `users`에 저장됩니다.
2. 설문 구조는 `surveys`와 `survey\_questions`에 저장됩니다.
3. 사용자가 설문을 제출하면 실제 답변이 `survey\_responses.answers`에 저장됩니다.
4. 관리자는 특정 `survey\_response`를 기반으로 `ai\_reports`를 생성합니다.
5. AI 생성 결과 원본은 `ai\_reports.original\_result`에 저장됩니다.
6. 관리자는 AI 원본을 검토하고, 사용자에게 보여줄 수정본을 `report\_revisions.revised\_result`에 저장합니다.
7. `report\_revisions.review\_status`가 `APPROVED`가 되면 사용자가 최종 결과로 조회할 수 있습니다.
8. 승인 후 `notifications`에 결과 준비 알림이 생성됩니다.
9. 설문 제출, 관리자 승인, 사용자 결과 조회 같은 주요 행동은 `audit\_logs`에 기록됩니다.

### 0.4 가장 중요한 보안 구조

이 DB 구조에서 가장 중요한 분리는 다음 두 가지입니다.

```text
AI 원본 결과: ai\_reports.original\_result
사용자에게 공개되는 결과: report\_revisions.revised\_result 중 APPROVED 상태
```

즉, AI가 만든 원본 결과를 사용자에게 바로 보여주지 않습니다.  
관리자가 검토하고 승인한 `ReportRevision`만 사용자 최종 결과로 공개됩니다.

또한 다음 데이터는 민감정보로 취급합니다.

* `survey\_responses.answers`
* `ai\_reports.original\_result`
* `report\_revisions.revised\_result`
* `users.password\_hash`
* `notifications.recipient`

이 데이터들은 필요 이상의 API 응답, 감사 로그, 알림 본문에 넣지 않는 것이 원칙입니다.

\---

## 1\. Overview

현재 backend는 의료/돌봄 관련 survey 응답, AI-generated draft, 관리자-검토ed 최종 결과, 감사 로그, 알림을 다룹니다.
DB 스키마의 핵심 원칙은 다음과 같습니다.

* `AIReport.original\_result`는 AI 원본 draft이며 관리자/internal 용도입니다.
* 사용자가 보는 최종 결과는 `ReportRevision.revised\_result` 중 `review\_status = APPROVED`인 record에서만 나옵니다.
* `SurveyResponse.answers`, `AIReport.original\_result`, `ReportRevision.revised\_result`는 민감 데이터로 취급합니다.
* 감사 로그와 알림은 action/참조/상태를 저장하되, report 내용이나 survey answer를 저장하지 않는 방향으로 설계되어 있습니다.
* 현재 active 스키마에는 legacy `care\_plans`, `verification\_codes` 테이블이 포함되지 않습니다.

## 2\. Current Clean 테이블 List

현재 `Base.metadata`와 마이그레이션 흐름에서 사용하는 clean 테이블은 다음 8개입니다.

|테이블|역할|
|-|-|
|`users`|계정, role, 활성 상태|
|`surveys`|설문 버전과 활성 설문 정보|
|`survey\_questions`|설문별 질문 정의|
|`survey\_responses`|사용자가 제출한 답변|
|`ai\_reports`|AI generation request/result draft와 generation 상태|
|`report\_revisions`|관리자 검토/revision/승인 결과|
|`audit\_logs`|민감 흐름에 대한 정제된 감사 기록|
|`notifications`|최종 결과 ready 알림 상태|

`care\_plans`, `verification\_codes`는 현재 active metadata/마이그레이션 대상이 아닙니다.

## 3\. 테이블 Role Summary

|테이블|주요 owner/참조|사용자 직접 노출 여부|보안 메모|
|-|-|-|-|
|`users`|`users.id`|일부 계정 정보만|`password\_hash`는 절대 반환/로그 대상이 아닙니다.|
|`surveys`|없음|USER/ADMIN 조회 가능|질문 정의는 민감한 답변 데이터가 아닙니다.|
|`survey\_questions`|`survey\_id`|survey 조회 시 사용|`question\_key`는 답변 검증 기준입니다.|
|`survey\_responses`|`user\_id`, `survey\_id`|소유자만 조회|`answers`는 민감 데이터입니다. 목록 응답에서는 답변 전문을 반환하지 않습니다.|
|`ai\_reports`|`survey\_response\_id`, `user\_id`|관리자/internal|`original\_result`는 사용자에게 직접 공개하지 않습니다.|
|`report\_revisions`|`ai\_report\_id`, `survey\_response\_id`, `user\_id`|APPROVED 상태만 사용자 결과로 공개|관리자 revised final source입니다.|
|`audit\_logs`|actor/target 참조|관리자 전용|`metadata`는 allowlist sanitizer를 거친 값만 저장하는 것을 전제로 합니다.|
|`notifications`|`user\_id`, `report\_revision\_id`|관리자 operational only|`recipient`는 PII이며 API 응답에서 raw 값으로 노출하지 않는 정책입니다.|

## 4\. 테이블 Details

### 4.1 `users`

모델: `backend/app/models/user.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK, indexed|고유 식별자입니다. 각 사용자 계정을 구분하는 기본 키입니다.|
|`email`|`String(255)`|no|unique index|로그인 식별자로 사용하는 이메일입니다. 중복 가입을 막기 위해 unique index가 적용됩니다.|
|`password\_hash`|`String(255)`|no||비밀번호 해시입니다. 원문 비밀번호가 아니며, API 응답이나 로그에 절대 포함하지 않습니다.|
|`role`|`String(20)`|no|`ck\_users\_role\_valid`|`USER` 또는 `ADMIN` 권한을 나타냅니다. 관리자 API 접근 여부를 판단하는 기준입니다.|
|`is\_active`|`Boolean`|no|default `True`|계정 활성 여부입니다. 비활성 계정은 로그인이나 보호된 기능 접근을 차단하는 기준으로 사용됩니다.|
|`is\_verified`|`Boolean`|no|default `False`|계정 검증 여부입니다. 현재 MVP에서는 향후 이메일 인증 등 확장을 위해 남겨둔 값입니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|record가 생성된 시각입니다.|
|`updated\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|record가 마지막으로 수정된 시각입니다.|

상태/enum-like values:

* `UserRole.USER`
* `UserRole.ADMIN`

### 4.2 `surveys`

모델: `backend/app/models/survey.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK, indexed|설문 식별자입니다. 설문 자체를 구분하는 기본 키입니다.|
|`title`|`String(255)`|no||설문 제목입니다. 사용자에게 표시되는 설문 이름으로 사용됩니다.|
|`description`|`Text`|yes||설문 설명입니다. 설문의 목적이나 안내 문구를 저장합니다.|
|`version`|`Integer`|no|default `1`|설문 버전입니다. 고정 설문을 변경하거나 확장할 때 구분 기준으로 사용할 수 있습니다.|
|`is\_active`|`Boolean`|no|default `True`|현재 활성 설문 여부입니다. `GET /api/surveys/active` 조회 기준으로 사용됩니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|record가 생성된 시각입니다.|
|`updated\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|record가 마지막으로 수정된 시각입니다.|

관계:

* `Survey` 1:N `SurveyQuestion`
* `Survey` 1:N `SurveyResponse`

### 4.3 `survey\_questions`

모델: `backend/app/models/survey.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK, indexed|질문 식별자입니다. 설문 문항 하나를 구분하는 기본 키입니다.|
|`survey\_id`|`UUID`|no|FK `surveys.id`, indexed, `ondelete=CASCADE`|이 질문이 속한 설문 ID입니다.|
|`question\_key`|`String(100)`|no|unique with `survey\_id`|답변 객체(`answers`)에서 사용하는 key입니다. 프론트엔드는 이 값을 기준으로 답변을 전송합니다.|
|`question\_text`|`Text`|no||사용자에게 표시할 질문 문구입니다.|
|`question\_type`|`String(30)`|no|`ck\_survey\_questions\_type\_valid`|질문의 입력 타입입니다. 예: `TEXT`, `SINGLE\_CHOICE`, `BOOLEAN` 등.|
|`options`|`JSONB`|yes||선택형 질문에서 사용할 선택지 등 추가 설정을 저장합니다.|
|`is\_required`|`Boolean`|no|default `True`|필수 응답 여부입니다. true이면 제출 시 해당 답변이 필요합니다.|
|`display\_order`|`Integer`|no|default `0`|화면에 질문을 표시할 순서입니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|질문 record가 생성된 시각입니다.|
|`updated\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|질문 record가 마지막으로 수정된 시각입니다.|

Constraint:

* `uq\_survey\_questions\_key`: `survey\_id`, `question\_key`

상태/enum-like values:

* `TEXT`
* `TEXTAREA`
* `NUMBER`
* `SINGLE\_CHOICE`
* `MULTIPLE\_CHOICE`
* `BOOLEAN`
* `DATE`

### 4.4 `survey\_responses`

모델: `backend/app/models/survey.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK, indexed|설문 응답 식별자입니다. 사용자가 제출한 응답 하나를 구분합니다.|
|`user\_id`|`UUID`|no|FK `users.id`, indexed, `ondelete=CASCADE`|제출자 ID입니다. request body를 신뢰하지 않고 서버의 current user 기준으로 설정합니다.|
|`survey\_id`|`UUID`|no|FK `surveys.id`, indexed, `ondelete=RESTRICT`|응답 대상 설문 ID입니다.|
|`answers`|`JSONB`|no||사용자가 제출한 설문 답변입니다. 민감정보로 취급하며 `audit\_logs`나 `notifications`에는 저장하지 않습니다.|
|`status`|`String(30)`|no|`ck\_survey\_responses\_status\_valid`|설문 응답의 처리 상태입니다.|
|`submitted\_at`|`DateTime(timezone=True)`|yes||사용자가 설문을 제출한 시각입니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|설문 응답 record가 생성된 시각입니다.|
|`updated\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|설문 응답 record가 마지막으로 수정된 시각입니다.|

상태/enum-like values:

* `SUBMITTED`
* `AI\_GENERATING`
* `AI\_GENERATED`
* `AI\_FAILED`
* `UNDER\_REVIEW`
* `REVISED`
* `APPROVED`
* `DELIVERED`

Security notes:

* 사용자는 자신의 `SurveyResponse`만 조회할 수 있어야 합니다.
* ownership mismatch는 resource enumeration 방지를 위해 404로 처리하는 endpoint가 있습니다.
* audit metadata에는 `answers` 전문를 넣지 않습니다.

### 4.5 `ai\_reports`

모델: `backend/app/models/ai\_report.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK, indexed|AI report 식별자입니다. AI 생성 record 하나를 구분합니다.|
|`survey\_response\_id`|`UUID`|no|FK `survey\_responses.id`, indexed, `ondelete=CASCADE`|AI report의 기준이 되는 설문 응답 ID입니다.|
|`user\_id`|`UUID`|no|FK `users.id`, indexed, `ondelete=CASCADE`|AI report 대상 사용자 ID입니다.|
|`provider`|`String(50)`|no||AI provider 이름입니다. 예: `placeholder`, `openai` 등.|
|`model\_name`|`String(100)`|yes||AI provider에서 사용할 모델 이름입니다.|
|`prompt\_version`|`String(100)`|no|default `care\_report\_v1`|프롬프트/요청 계약 버전입니다. AI 입력 구조가 바뀔 때 구분하는 기준입니다.|
|`prompt\_input\_summary`|`JSONB`|yes||민감정보를 제거한 provider 공통 입력 요약입니다. 전체 설문 답변이나 full prompt를 저장하지 않습니다.|
|`original\_result`|`JSONB`|yes||AI가 생성한 원본 초안입니다. 관리자 검토용으로만 사용하며 `USER` API에는 직접 반환하지 않습니다.|
|`generation\_status`|`String(30)`|no|`ck\_ai\_reports\_generation\_status\_valid`|AI report 생성 흐름의 상태입니다.|
|`error\_message`|`Text`|yes||AI provider 실패 시 저장하는 안전한 요약 메시지입니다. raw exception, API key, prompt, stack trace를 저장하지 않습니다.|
|`token\_usage`|`JSONB`|yes||AI provider가 제공한 token 사용량 요약입니다. 관리자/내부 확인용입니다.|
|`generated\_at`|`DateTime(timezone=True)`|yes||AI 생성이 완료된 시각입니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|AI report record가 생성된 시각입니다.|
|`updated\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|AI report record가 마지막으로 수정된 시각입니다.|

상태/enum-like values:

* `PENDING`
* `GENERATING`
* `GENERATED`
* `FAILED`

Security notes:

* `original\_result`는 관리자 검토 참조입니다.
* 사용자 결과 API는 `AIReport.original\_result`가 아니라 approved `ReportRevision.revised\_result`를 사용합니다.
* `error\_message`는 raw provider exception, stack trace, API key, 프롬프트, raw 응답를 저장하지 않는 안전하게 요약된 메시지만 저장해야 합니다.

### 4.6 `report\_revisions`

모델: `backend/app/models/report\_revision.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK, indexed|검토본/결과 식별자입니다. 관리자 revision 하나를 구분합니다.|
|`ai\_report\_id`|`UUID`|no|FK `ai\_reports.id`, indexed, `ondelete=CASCADE`|이 revision이 기반으로 삼는 원본 AIReport ID입니다.|
|`survey\_response\_id`|`UUID`|no|FK `survey\_responses.id`, indexed, `ondelete=CASCADE`|이 revision이 연결된 원본 설문 응답 ID입니다.|
|`user\_id`|`UUID`|no|FK `users.id`, indexed, `ondelete=CASCADE`|최종 결과의 소유자 ID입니다. 사용자 결과 조회 시 current user와 함께 필터링됩니다.|
|`revised\_result`|`JSONB`|yes||관리자가 검토·수정한 결과 본문입니다. `APPROVED` 상태가 된 뒤 사용자 최종 결과의 기준이 됩니다.|
|`revision\_note`|`Text`|yes||관리자 내부 검토 메모입니다. 사용자에게 공개되는 최종 결과가 아닙니다.|
|`review\_status`|`String(30)`|no|`ck\_report\_revisions\_review\_status\_valid`|관리자 검토/승인 흐름의 상태입니다.|
|`reviewed\_by`|`UUID`|yes|FK `users.id`, indexed, `ondelete=SET NULL`|검토 또는 수정 작업을 수행한 관리자 ID입니다.|
|`approved\_by`|`UUID`|yes|FK `users.id`, indexed, `ondelete=SET NULL`|승인 작업을 수행한 관리자 ID입니다.|
|`reviewed\_at`|`DateTime(timezone=True)`|yes||검토 또는 수정이 이루어진 시각입니다.|
|`approved\_at`|`DateTime(timezone=True)`|yes||최종 승인이 이루어진 시각입니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|revision record가 생성된 시각입니다.|
|`updated\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|revision record가 마지막으로 수정된 시각입니다.|

Indexes/constraints:

* `ix\_report\_revisions\_ai\_report\_id`
* `ix\_report\_revisions\_survey\_response\_id`
* `ix\_report\_revisions\_user\_id`
* `ix\_report\_revisions\_review\_status`
* `ix\_report\_revisions\_reviewed\_by`
* `ix\_report\_revisions\_approved\_by`
* `uq\_report\_revisions\_one\_approved\_per\_ai\_report`: partial unique index on `ai\_report\_id` where `review\_status = 'APPROVED'`

상태/enum-like values:

* `DRAFT`
* `UNDER\_REVIEW`
* `REVISED`
* `APPROVED`
* `REJECTED`

Security notes:

* 승인 gate의 기준는 `report\_revisions.review\_status = APPROVED`입니다.
* 한 `AIReport`당 `APPROVED` revision은 partial unique index로 하나만 허용됩니다.
* 사용자는 unapproved revision을 볼 수 없습니다.
* 사용자 결과 API는 `current\_user.id`와 `review\_status = APPROVED`를 함께 필터링해야 합니다.

### 4.7 `audit\_logs`

모델: `backend/app/models/audit\_log.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK|감사 로그 식별자입니다. 감사 이벤트 하나를 구분합니다.|
|`actor\_user\_id`|`UUID`|yes|FK `users.id`, indexed, `ondelete=SET NULL`|작업을 수행한 사용자 ID입니다. 시스템 이벤트라면 비어 있을 수 있습니다.|
|`actor\_role`|`String(30)`|no|`ck\_audit\_logs\_actor\_role\_valid`|작업 수행자의 역할입니다. `USER`, `ADMIN`, `SYSTEM` 중 하나입니다.|
|`action`|`String(80)`|no|`ck\_audit\_logs\_action\_valid`|기록된 감사 이벤트의 종류입니다. 예: 로그인, 설문 제출, 관리자 승인 등.|
|`target\_type`|`String(50)`|no|`ck\_audit\_logs\_target\_type\_valid`|작업 대상 리소스의 종류입니다. 예: `SURVEY\_RESPONSE`, `AI\_REPORT`, `FINAL\_RESULT` 등.|
|`target\_id`|`UUID`|yes|indexed|작업 대상 리소스의 ID입니다.|
|`target\_user\_id`|`UUID`|yes|FK `users.id`, indexed, `ondelete=SET NULL`|작업의 영향을 받는 사용자 ID입니다.|
|`request\_id`|`String(100)`|yes||요청을 추적하기 위한 ID입니다. 로그 연계나 문제 추적에 사용할 수 있습니다.|
|`ip\_address`|`String(100)`|yes||요청 IP입니다. 운영 추적용이며 민감하게 취급해야 합니다.|
|`user\_agent`|`Text`|yes||요청 user agent입니다. 클라이언트 환경 확인용입니다.|
|`metadata`|`JSONB`|yes|DB 컬럼 name|민감정보를 제거한 metadata입니다. SQLAlchemy 코드에서는 `event\_metadata` 속성으로 다룹니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`, indexed|감사 로그가 기록된 시각입니다.|

Actor role values:

* `USER`
* `ADMIN`
* `SYSTEM`

Target type values:

* `USER`
* `SURVEY\_RESPONSE`
* `AI\_REPORT`
* `REPORT\_REVISION`
* `FINAL\_RESULT`
* `SYSTEM`

Action values:

* `USER\_REGISTERED`
* `USER\_LOGGED\_IN`
* `SURVEY\_RESPONSE\_SUBMITTED`
* `ADMIN\_CREATED\_AI\_REPORT`
* `ADMIN\_TRIGGERED\_AI\_GENERATION`
* `ADMIN\_VIEWED\_AI\_REPORT`
* `ADMIN\_CREATED\_REPORT\_REVISION`
* `ADMIN\_UPDATED\_REPORT\_REVISION`
* `ADMIN\_APPROVED\_REPORT\_REVISION`
* `USER\_VIEWED\_FINAL\_RESULT`
* `USER\_LOGIN\_FAILED`
* `AI\_GENERATION\_FAILED`
* `ADMIN\_VIEWED\_SURVEY\_RESPONSE`
* `ADMIN\_VIEWED\_AUDIT\_LOG`
* `USER\_ACCOUNT\_DISABLED`

Security notes:

* 감사 로그는 action과 참조를 추적하기 위한 테이블입니다.
* `metadata`에는 full survey answers, AI 프롬프트, `original\_result`, `revised\_result`, 최종 결과 content, token, API key, stack trace를 저장하지 않습니다.
* 감사 로그 read API는 관리자 전용입니다.

### 4.8 `notifications`

모델: `backend/app/models/notification.py`

|컬럼|Type|Nullable|Key/Constraint|설명|
|-|-|-|-|-|
|`id`|`UUID`|no|PK|알림 식별자입니다. 알림 record 하나를 구분합니다.|
|`user\_id`|`UUID`|no|FK `users.id`, indexed, `ondelete=CASCADE`|알림 수신 대상 사용자 ID입니다.|
|`report\_revision\_id`|`UUID`|no|FK `report\_revisions.id`, indexed, `ondelete=CASCADE`|알림이 연결된 승인 결과 revision ID입니다.|
|`notification\_type`|`String(50)`|no|`ck\_notifications\_notification\_type\_valid`, indexed|알림 종류입니다. 현재는 `FINAL\_RESULT\_READY`를 사용합니다.|
|`channel`|`String(30)`|no|`ck\_notifications\_channel\_valid`, indexed|알림 채널입니다. 현재 MVP에서는 `EMAIL` 중심이며 `SMS`, `KAKAO`는 향후 확장용입니다.|
|`status`|`String(30)`|no|`ck\_notifications\_status\_valid`, indexed|알림 발송 흐름의 상태입니다.|
|`recipient`|`String(255)`|yes||이메일 주소 등 수신자 정보입니다. PII이므로 API 응답이나 감사 metadata에 raw 값으로 노출하지 않습니다.|
|`subject`|`String(255)`|yes||알림 제목입니다. 결과 본문이나 건강정보를 포함하지 않는 안전한 공통 제목을 사용합니다.|
|`message\_template`|`String(100)`|yes||알림 본문 템플릿 key입니다. 예: `final\_result\_ready\_v1`.|
|`provider`|`String(100)`|yes||알림 발송 provider 이름입니다. 기본 로컬 환경에서는 `placeholder`를 사용합니다.|
|`provider\_message\_id`|`String(255)`|yes||email provider가 반환한 메시지 ID입니다. placeholder provider에서는 고정된 테스트용 ID가 들어갈 수 있습니다.|
|`error\_message`|`Text`|yes||발송 실패 시 저장하는 안전한 요약 메시지입니다. raw provider 오류나 secret을 저장하지 않습니다.|
|`sent\_at`|`DateTime(timezone=True)`|yes||알림 발송이 완료된 시각입니다.|
|`created\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`, indexed|알림 record가 생성된 시각입니다.|
|`updated\_at`|`DateTime(timezone=True)`|no|서버 기본값 `now()`|알림 record가 마지막으로 수정된 시각입니다.|

Constraint:

* `uq\_notifications\_revision\_type\_channel`: `report\_revision\_id`, `notification\_type`, `channel`

알림 type values:

* `FINAL\_RESULT\_READY`

Channel values:

* `EMAIL`
* `SMS`
* `KAKAO`

상태 values:

* `PENDING`
* `SENDING`
* `SENT`
* `FAILED`
* `SKIPPED`

Security notes:

* 알림은 결과 도착 안내용이지 result delivery 수단이 아닙니다.
* email body는 report content, risk level, recommendations, diagnosis, survey answers를 포함하지 않아야 합니다.
* `recipient`는 PII이므로 audit metadata나 일반 응답에 넣지 않습니다.
* real SMTP/Gmail/SendGrid provider는 현재 구현되어 있지 않고 placeholder provider가 기본입니다.

## 5\. 관계 Summary

주요 관계은 다음과 같습니다.

* `users.id` 1:N `survey\_responses.user\_id`
* `users.id` 1:N `ai\_reports.user\_id`
* `users.id` 1:N `report\_revisions.user\_id`
* `users.id` 1:N `notifications.user\_id`
* `surveys.id` 1:N `survey\_questions.survey\_id`
* `surveys.id` 1:N `survey\_responses.survey\_id`
* `survey\_responses.id` 1:N `ai\_reports.survey\_response\_id`
* `survey\_responses.id` 1:N `report\_revisions.survey\_response\_id`
* `ai\_reports.id` 1:N `report\_revisions.ai\_report\_id`
* `report\_revisions.id` 1:N `notifications.report\_revision\_id`
* `users.id` 1:N `audit\_logs.actor\_user\_id`
* `users.id` 1:N `audit\_logs.target\_user\_id`
* `users.id` 1:N `report\_revisions.reviewed\_by`
* `users.id` 1:N `report\_revisions.approved\_by`

## 6\. Mermaid ERD

```mermaid
erDiagram
    users ||--o{ survey\_responses : submits
    users ||--o{ ai\_reports : owns
    users ||--o{ report\_revisions : owns
    users ||--o{ notifications : receives
    users ||--o{ audit\_logs : actor

    surveys ||--o{ survey\_questions : has
    surveys ||--o{ survey\_responses : receives

    survey\_responses ||--o{ ai\_reports : source
    survey\_responses ||--o{ report\_revisions : source

    ai\_reports ||--o{ report\_revisions : reviewed\_as
    report\_revisions ||--o{ notifications : triggers

    users {
        UUID id PK
        string email
        string password\_hash
        string role
        boolean is\_active
        boolean is\_verified
    }

    surveys {
        UUID id PK
        string title
        integer version
        boolean is\_active
    }

    survey\_questions {
        UUID id PK
        UUID survey\_id FK
        string question\_key
        string question\_type
        JSONB options
    }

    survey\_responses {
        UUID id PK
        UUID user\_id FK
        UUID survey\_id FK
        JSONB answers
        string status
    }

    ai\_reports {
        UUID id PK
        UUID survey\_response\_id FK
        UUID user\_id FK
        JSONB original\_result
        string generation\_status
    }

    report\_revisions {
        UUID id PK
        UUID ai\_report\_id FK
        UUID user\_id FK
        JSONB revised\_result
        string review\_status
    }

    audit\_logs {
        UUID id PK
        UUID actor\_user\_id FK
        string action
        string target\_type
        UUID target\_id
        JSONB metadata
    }

    notifications {
        UUID id PK
        UUID user\_id FK
        UUID report\_revision\_id FK
        string notification\_type
        string channel
        string status
    }
```

## 7\. 상태 Flow Summary

### `ai\_reports.generation\_status`

```text
PENDING -> GENERATING -> GENERATED
PENDING -> GENERATING -> FAILED
```

현재 기본 테스트와 기본 로컬 실행에서는 실제 OpenAI 호출을 사용하지 않습니다.
`placeholder` provider는 기본값이며 외부 OpenAI API를 호출하지 않습니다.

### `report\_revisions.review\_status`

```text
DRAFT -> UNDER\_REVIEW -> REVISED -> APPROVED
DRAFT -> REVISED -> APPROVED
UNDER\_REVIEW -> REVISED
REVISED -> UNDER\_REVIEW
DRAFT/UNDER\_REVIEW/REVISED -> REJECTED
```

실제 승인 endpoint는 보수적으로 `REVISED` 상태의 revision만 approve할 수 있도록 설계되어 있습니다.
`PATCH` endpoint는 `APPROVED`를 직접 설정할 수 없습니다.

### `notifications.status`

```text
PENDING -> SENDING -> SENT
PENDING -> SENDING -> FAILED
FAILED -> PENDING -> SENDING -> SENT
FAILED -> PENDING -> SENDING -> FAILED
```

`send`는 `PENDING` 대상이고, `retry`는 `FAILED` 대상입니다.
placeholder email provider는 실제 email을 보내지 않고 `SENT` 상태 검증용으로 사용됩니다.

## 8\. Security And Data Exposure Notes

다음 데이터는 스키마에 존재하더라도 API 응답이나 로그/audit/알림에서 노출을 제한해야 합니다.

* `users.password\_hash`
* `survey\_responses.answers`
* `ai\_reports.prompt\_input\_summary`
* `ai\_reports.original\_result`
* `ai\_reports.error\_message` 중 raw provider detail
* `ai\_reports.token\_usage`는 관리자/internal 용도
* `report\_revisions.revised\_result` 중 unauthorized/unapproved content
* `report\_revisions.revision\_note`
* `audit\_logs.metadata`에 들어갈 수 있는 민감 payload
* `notifications.recipient`
* `notifications.error\_message` 중 raw provider detail

사용자 최종 결과 API는 다음 조건을 반드시 만족해야 합니다.

* `report\_revisions.user\_id = current\_user.id`
* `report\_revisions.review\_status = APPROVED`
* `AIReport.original\_result`를 반환하지 않습니다.
* 다른 사용자의 result는 존재 여부를 노출하지 않도록 404 처리

audit metadata에는 다음을 저장하지 않습니다.

* password, token, API key, SMTP password
* full survey answers
* 프롬프트/full 프롬프트
* `AIReport.original\_result`
* `ReportRevision.revised\_result`
* 최종 결과 content
* raw provider 응답
* stack trace
* sensitive request body

알림/email에는 다음을 포함하지 않습니다.

* 최종 결과 content
* risk level
* recommendations
* diagnosis
* survey answers
* AI가 생성한 원본 초안

## 9\. Alembic 마이그레이션 Map

현재 마이그레이션 chain은 다음 순서입니다.

|Revision|File|Creates|Notes|
|-|-|-|-|
|`b1d91e2b2e45`|`backend/alembic/versions/b1d91e2b2e45\_create\_users\_table.py`|`users`|최초 user 테이블|
|`d2792b1d3460`|`backend/alembic/versions/d2792b1d3460\_create\_survey\_tables.py`|`surveys`, `survey\_questions`, `survey\_responses`|survey foundation|
|`03b4c91cf9d6`|`backend/alembic/versions/03b4c91cf9d6\_create\_ai\_reports\_table.py`|`ai\_reports`|AI report draft/generation 테이블|
|`ba8718077242`|`backend/alembic/versions/ba8718077242\_create\_report\_revisions\_table.py`|`report\_revisions`|partial unique index로 AIReport 하나당 승인된 revision 하나|
|`865f50213aa7`|`backend/alembic/versions/865f50213aa7\_create\_audit\_logs\_table.py`|`audit\_logs`|sanitized audit trail|
|`11a8b446b0dc`|`backend/alembic/versions/11a8b446b0dc\_create\_notifications\_table.py`|`notifications`|최종 결과 ready 알림|

현재 예상 head:

```text
11a8b446b0dc (head)
```

마이그레이션 검토 기준:

* `care\_plans` create/drop operation은 포함되어 있지 않습니다.
* `verification\_codes` create/drop operation은 포함되어 있지 않습니다.
* legacy 테이블 drop을 자동 생성하지 않도록 `backend/alembic/env.py`의 `include\_object`가 reflected legacy 테이블을 metadata 외부 object로 제외합니다.

## 10\. Local DB Setup Reminder

Windows PowerShell 기준 예시입니다.

```powershell
cd backend
python -m alembic -c alembic.ini upgrade head
python -m alembic -c alembic.ini current
python scripts/seed\_fixed\_survey.py
python scripts/create\_admin.py
```

스키마 확인이 필요하면 다음 기준을 확인합니다.

```powershell
python -m alembic -c alembic.ini current
```

예상 결과:

```text
11a8b446b0dc (head)
```

## 11\. Deferred Or Not Currently In Schema

현재 MVP 스키마에 포함되지 않았거나 의도적으로 deferred된 항목입니다.

* `care\_plans`: legacy 테이블/모델 흐름이며 현재 active backend 스키마가 아닙니다.
* `verification\_codes`: legacy 인증 흐름이며 현재 active backend 스키마가 아닙니다.
* 알림 audit event 전용 action 추가: 현재 deferred입니다.
* real SMTP/Gmail/SendGrid provider 전용 credential 테이블: 현재 없습니다.
* real OpenAI provider usage history 테이블: 현재 없습니다.
* production-grade secret management 테이블: 현재 없습니다.
* report revision history/audit snapshot 테이블 beyond `audit\_logs`: 현재 없습니다.

위 항목을 추가하려면 별도 Step에서 모델, 마이그레이션, security 검토를 먼저 진행해야 합니다.

