# 통합 후속 설계 결정 사항

이 문서는 frontend/backend 재통합 검토에서 발견했지만, 현재 단계에서 임의로 바꾸면 데이터 계약이나 기존 흐름에 영향을 줄 수 있는 항목을 정리합니다. 아래 항목은 버그를 방치한다는 의미가 아니라, 팀 합의 후 별도 작업으로 처리해야 한다는 의미입니다.

## 1. Caregiver 요청과 배정 도메인 통합

현재 caregiver 관련 흐름은 두 모델에 나뉘어 있습니다.

- `CaregiverMatchRequest`: `PENDING`, `ACCEPTED`, `REJECTED`, `CANCELED`
- `CaregiverAssignment`: `REQUESTED`, `ACCEPTED`, `REJECTED`, `ACTIVE`, `CANCELLED`, `COMPLETED`

두 모델 모두 환자와 caregiver의 연결 요청을 다루지만, caregiver 참조 대상과 상태 전이 규칙이 다릅니다. 최신 보호자·간병인·관리자 화면은 주로 `CaregiverAssignment` 흐름을 사용합니다.

### 위험

- 같은 배정이 두 테이블에 서로 다른 상태로 남을 수 있습니다.
- `CANCELED`와 `CANCELLED`처럼 같은 의미의 상태 표기가 다릅니다.
- 어느 모델이 운영상 source of truth인지 신규 개발자가 판단하기 어렵습니다.

### 권장 결정

`CaregiverAssignment`를 정식 배정 workflow의 source of truth로 두는 방향을 우선 검토합니다. `CaregiverMatchRequest`의 데이터와 endpoint가 실제로 더 필요한지 확인한 뒤, 유지·이관·폐기 정책을 정해야 합니다.

결정 전에는 기존 테이블 삭제, 상태 enum 변경, 대량 데이터 이관 migration을 만들지 않습니다.

## 2. 환자 등록과 설문 저장의 단일 트랜잭션

현재 `frontend/src/app/guardian/patients/new/page.tsx`는 다음 순서로 두 API를 호출합니다.

1. 환자 생성
2. 활성 설문 조회
3. `SurveyResponse` 저장
4. 설문 저장 실패 시 생성한 환자를 `DELETE`로 보상 처리

이 방식은 정상 흐름에서는 동작하지만, 환자 생성 후 네트워크가 끊기거나 보상 `DELETE`까지 실패하면 설문 응답이 없는 불완전한 환자가 남을 수 있습니다.

### 권장 결정

환자와 최초 설문 응답을 하나의 DB transaction으로 저장하는 backend endpoint 또는 service를 별도로 설계합니다. 요청 schema, 기존 환자 생성 endpoint와의 관계, 재시도 시 idempotency 정책을 먼저 합의해야 합니다.

결정 전에는 frontend 보상 삭제 로직을 제거하지 않습니다.

## 3. `USER`와 `GUARDIAN` 역할 호환 정책

현재 계정 모델에는 `USER`, `GUARDIAN`, `CAREGIVER`, `ADMIN`이 함께 존재합니다. 신규 보호자 전용 endpoint는 server-side `require_guardian`을 사용하지만, 일반 로그인 화면은 기존 `USER`도 보호자 화면으로 이동시켜 과거 계정과의 UI 호환성을 유지합니다.

따라서 `USER` 계정은 보호자 화면에 진입할 수 있어도 `GUARDIAN` 전용 API에서 `403`을 받을 수 있습니다.

### 권장 결정

다음 중 하나를 팀 정책으로 확정해야 합니다.

- 기존 `USER`를 `GUARDIAN`으로 이관하고 `USER` 역할을 단계적으로 폐기
- `USER`를 제한된 일반 사용자로 유지하고 별도 화면과 권한을 제공
- 전환 기간에만 명시적인 호환 dependency를 제공

권한 경계를 약화시키는 방식으로 `require_guardian`을 임시 우회하지 않습니다. 역할 이관이 필요하면 데이터 확인과 migration 계획을 먼저 세웁니다.

## 4. Migration 이력 관리 원칙

공유되거나 적용된 Alembic revision은 생성 후 내용을 수정하지 않는 것을 원칙으로 합니다. schema 보완은 새 revision으로 추가해야 팀원별 DB와 migration graph가 달라지는 문제를 피할 수 있습니다.

현재 통합 전용 DB는 code head까지 적용해 검증하며, 기존 개발 DB를 자동으로 덮어쓰지 않습니다.

## 5. AI report `format` 검증 정책

최신 통합 branch의 `AIReportOutput`은 LLM이 잘못된 `format`을 반환해도 `structured_care_report_v1`로 자동 보정합니다. 반면 기존 contract test는 임의의 잘못된 `format`을 `ValidationError`로 거부해야 한다고 정의합니다.

현재 전체 backend test 결과는 아래 1건만 실패합니다.

```text
257 passed, 1 skipped, 1 failed
test_ai_report_output_contract_rejects_wrong_format
```

### 선택지

1. 모든 잘못된 값을 자동 보정
   - 장점: 사소한 LLM 형식 실수로 전체 생성이 실패하는 경우가 줄어듭니다.
   - 단점: provider가 다른 계약의 응답을 반환해도 정상 결과처럼 저장할 수 있습니다.

2. 모든 잘못된 값을 거부
   - 장점: 저장되는 AI 결과의 계약이 명확하고 provider 오류를 조기에 발견할 수 있습니다.
   - 단점: 내용은 정상인데 `format`만 잘못된 경우에도 생성이 실패합니다.

3. 확인된 별칭만 제한적으로 보정
   - 예: `AIReportOutput`은 `structured_care_report_v1`로 보정하지만, `provider_specific_format` 같은 임의 값은 거부합니다.
   - 형식 안정성과 복구 가능성을 함께 확보할 수 있습니다.

### 추천안

3번을 우선 추천합니다. 단, AI 담당자가 실제 provider 응답에서 어떤 잘못된 값이 발생했는지 확인한 후 허용할 별칭을 명시해야 합니다. 임의 문자열을 전부 정상값으로 바꾸는 방식은 피합니다.

### 팀 결정 질문

- `format`은 엄격한 version contract입니까, 표시용 metadata입니까?
- 자동 보정이 필요했던 실제 OpenAI 응답 사례가 있습니까?
- 허용할 별칭을 `AIReportOutput` 하나로 제한해도 됩니까?

## 6. Frontend dependency 보안 업데이트

최신 `package-lock.json`으로 `npm ci`와 `npm audit`을 실행한 결과, production dependency에서 다음 항목이 보고됐습니다.

```text
1 moderate, 2 high
```

주요 대상은 `next`가 포함하는 `postcss`, `sharp`입니다. `npm audit fix --force`는 breaking change가 발생할 수 있는 버전 변경을 제안하므로 자동 적용하지 않았습니다.

### 권장 처리

1. frontend 담당자가 사용할 Next.js 목표 버전을 정합니다.
2. 별도 branch에서 dependency를 명시적으로 업데이트합니다.
3. `npm ci`, `npm run build`, `npm run lint`를 실행합니다.
4. 로그인과 역할별 화면, 이미지가 있는 화면, Vercel build를 회귀 검증합니다.
5. 검증 후 `package.json`과 `package-lock.json`을 함께 반영합니다.

### 팀 결정 질문

- 현재 prototype에서 즉시 upgrade할지, 배포 안정화 직전에 처리할지 결정이 필요합니다.
- Vercel production 배포 전에 반드시 해소할 취약점 범위를 정해야 합니다.

## 7. React hook 및 lint warning 정리 범위

Frontend build와 lint는 성공했지만 lint warning 22건이 남아 있습니다. 단순 미사용 import·변수는 기능 변화 없이 정리할 수 있지만, `useEffect` dependency warning은 실행 시점과 상태 갱신 횟수를 바꿀 수 있습니다.

### 권장 처리

- 미사용 import, 변수, 불필요한 `eslint-disable`은 담당 파일과 충돌하지 않을 때 정리합니다.
- `react-hooks/exhaustive-deps` warning은 무조건 dependency를 추가하지 않습니다.
- 해당 화면 담당자가 effect의 의도와 API 재호출 가능성을 확인한 후 수정합니다.

현재 확인된 hook 관련 화면은 다음과 같습니다.

- `guardian/health-test/go-no-go`
- `guardian/patients/[patientId]`

### 팀 결정 질문

- 위 화면을 현재 수정 중인 frontend 담당자가 있는지 확인해야 합니다.
- warning 정리를 별도 품질 PR로 분리할지 결정해야 합니다.

## 8. 공유 Supabase migration 적용 절차

로컬 통합 DB는 `120b2067b2fb (head)`까지 정상 적용됐습니다. 이 revision은 `caregiver_assignments.start_date`, `end_date`를 필수로 만들고 날짜 범위 check constraint를 추가합니다.

기존 row 중 날짜가 비어 있거나 `end_date < start_date`인 데이터가 있으면 migration이 의도적으로 중단됩니다. 로컬 DB의 위반 row는 0건이었지만 공유 Supabase 상태는 별도로 확인해야 합니다.

### 적용 전 확인

```sql
SELECT COUNT(*)
FROM caregiver_assignments
WHERE start_date IS NULL
   OR end_date IS NULL
   OR end_date < start_date;
```

조회 결과에 실제 개인정보나 환자 정보는 포함하지 않고 count만 공유합니다.

### 권장 처리

1. Supabase의 현재 Alembic revision을 확인합니다.
2. 위반 row count를 확인합니다.
3. 위반 row가 있으면 임의 날짜로 채우지 말고 데이터 정리 정책을 결정합니다.
4. DB backup 또는 복구 지점을 확인합니다.
5. 담당자 한 명이 `alembic upgrade head`를 실행합니다.
6. Render backend 기동과 배정 생성·수정 flow를 확인합니다.

### 팀 결정 질문

- migration 실행 담당자와 실행 시간을 정해야 합니다.
- 기존 날짜 누락 row를 수정·삭제·보존 중 어떤 방식으로 처리할지 결정해야 합니다.
- Render 배포 과정에서 migration을 수동 실행할지 별도 release command로 관리할지 결정해야 합니다.

## 다음 결정 순서

1. AI report `format`의 허용·보정 정책 결정
2. 공유 Supabase의 revision과 assignment 날짜 위반 row count 확인
3. Frontend dependency update 시점과 담당자 결정
4. `CaregiverAssignment`를 canonical model로 사용할지 결정
5. `USER` 계정의 유지 또는 `GUARDIAN` 이관 정책 결정
6. 환자 등록 + 최초 설문 저장 통합 API 계약 작성
7. React hook warning 담당 화면 확인
8. 결정된 항목별 migration과 테스트 범위를 별도 PR로 분리

