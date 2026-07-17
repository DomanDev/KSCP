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

## 다음 결정 순서

1. `CaregiverAssignment`를 canonical model로 사용할지 결정
2. `USER` 계정의 유지 또는 `GUARDIAN` 이관 정책 결정
3. 환자 등록 + 최초 설문 저장 통합 API 계약 작성
4. 결정된 항목별 migration과 테스트 범위를 별도 PR로 분리

