# 감사·운영 로그 수집 항목

이 문서는 현재 코드에서 실제로 생성되는 감사 로그와 운영 로그를 팀원이 빠르게 확인하기 위한 목록입니다.

- 감사 로그는 누가 어떤 중요 작업을 수행했는지 추적합니다.
- 운영 로그는 AI 생성 실패, 알림 전송 실패처럼 관리자가 대응해야 하는 시스템 상태를 묶어서 관리합니다.
- 아래 목록은 enum 선언만이 아니라 실제 `AuditService` 또는 `OperationalEventService` 호출이 연결된 항목을 기준으로 작성했습니다.

## 감사 로그

감사 로그는 `audit_logs`에 한 건씩 보존됩니다. `HIGH`이면서 확인이 필요한 항목은 관리자가 확인 처리할 수 있으며, 확인 정보는 별도 이력으로 남습니다.

| 화면 표시 | action | 기록 시점 | 대상 | 위험도 | 관리자 확인 |
|---|---|---|---|---|---|
| 사용자 가입 | `USER_REGISTERED` | 회원가입 성공 | `USER` | `INFO` | 불필요 |
| 사용자 로그인 | `USER_LOGGED_IN` | 일반·테스트 로그인 성공 | `USER` | `INFO` | 불필요 |
| 로그인 실패 | `USER_LOGIN_FAILED` | 인증 정보 불일치 또는 비활성 계정 로그인 실패 | `SYSTEM` | `MEDIUM` | 불필요 |
| 반복 로그인 실패 감지 | `REPEATED_LOGIN_FAILURE_DETECTED` | 같은 IP에서 10분 내 로그인 실패가 5회 이상 발생 | `SYSTEM` | `HIGH` | 필요 |
| 사용자 비밀번호 변경 | `USER_CHANGED_PASSWORD` | 로그인 사용자가 자신의 비밀번호 변경 | `USER` | `MEDIUM` | 불필요 |
| 설문 응답 제출 | `SURVEY_RESPONSE_SUBMITTED` | 보호자가 환자 설문을 신규 저장하거나 갱신 | `SURVEY_RESPONSE` | `LOW` | 불필요 |
| 설문 응답 조회 | `ADMIN_VIEWED_SURVEY_RESPONSE` | 관리자가 설문 응답 상세 조회 | `SURVEY_RESPONSE` | `MEDIUM` | 불필요 |
| AI 보고서 생성 | `ADMIN_CREATED_AI_REPORT` | 관리자가 설문 응답으로 AI 보고서 레코드 생성 | `AI_REPORT` | `MEDIUM` | 불필요 |
| AI 보고서 생성 요청 | `USER_REQUESTED_AI_REPORT` | 보호자가 AI 케어 스케줄 생성 요청 | `AI_REPORT` | `LOW` | 불필요 |
| AI 생성 실행 | `ADMIN_TRIGGERED_AI_GENERATION` | 관리자가 AI 생성 실행 | `AI_REPORT` | 성공 시 `INFO`, 실패 시 `HIGH` | 실패 시 필요 |
| AI 보고서 조회 | `ADMIN_VIEWED_AI_REPORT` | 관리자가 AI 보고서 상세 조회 | `AI_REPORT` | `MEDIUM` | 불필요 |
| AI 생성 요청 삭제 | `ADMIN_DELETED_AI_REQUEST` | 관리자가 실패·거절된 AI 요청 삭제 | `AI_REPORT` | `HIGH` | 필요 |
| 검토본 생성 | `ADMIN_CREATED_REPORT_REVISION` | 관리자가 AI 결과의 검토본 생성 | `REPORT_REVISION` | `MEDIUM` | 불필요 |
| 검토본 수정 | `ADMIN_UPDATED_REPORT_REVISION` | 관리자가 검토본 내용 또는 상태 수정 | `REPORT_REVISION` | `MEDIUM` | 불필요 |
| 검토본 최종 승인 | `ADMIN_APPROVED_REPORT_REVISION` | 관리자가 검토본 최종 승인 | `REPORT_REVISION` | `HIGH` | 필요 |
| 최종 결과 조회 | `USER_VIEWED_FINAL_RESULT` | 보호자가 승인된 최종 결과 상세 조회 | `FINAL_RESULT` | `LOW` | 불필요 |
| 관리자 사용자 생성 | `ADMIN_CREATED_USER` | 관리자가 사용자 계정 생성 | `USER` | 일반 역할 `MEDIUM`, `ADMIN` 생성 시 `HIGH` | `ADMIN` 생성 시 필요 |
| 관리자 사용자 정보 수정 | `ADMIN_UPDATED_USER` | 관리자가 사용자 기본 정보 수정 | `USER` | `MEDIUM` | 불필요 |
| 사용자 역할 변경 | `USER_ROLE_CHANGED` | 관리자가 사용자 역할 변경 | `USER` | `HIGH` | 필요 |
| 사용자 계정 활성화 | `USER_ACCOUNT_ENABLED` | 관리자가 비활성 계정을 활성화 | `USER` | `HIGH` | 필요 |
| 사용자 계정 비활성화 | `USER_ACCOUNT_DISABLED` | 관리자가 활성 계정을 비활성화 | `USER` | `HIGH` | 필요 |
| 관리자 비밀번호 재설정 | `ADMIN_RESET_USER_PASSWORD` | 관리자가 사용자 임시 비밀번호 발급 | `USER` | `HIGH` | 필요 |
| 환자 삭제 | `PATIENT_DELETED` | 보호자가 자신이 소유한 환자 삭제 | `PATIENT` | `HIGH` | 필요 |
| 관리자 환자 상세 조회 | `ADMIN_VIEWED_PATIENT_DETAIL` | 관리자가 환자 상세 모달 조회 | `PATIENT` | `MEDIUM` | 불필요 |
| 간병인 승인 스케줄 조회 | `CAREGIVER_VIEWED_APPROVED_SCHEDULE` | 간병인이 배정 요청에 연결된 승인 스케줄 조회 | `CAREGIVER_ASSIGNMENT` | `MEDIUM` | 불필요 |
| 간병인 배정 요청 | `CAREGIVER_ASSIGNMENT_REQUESTED` | 보호자가 간병인에게 배정 요청 | `CAREGIVER_ASSIGNMENT` | `LOW` | 불필요 |
| 간병인 배정 수락 | `CAREGIVER_ASSIGNMENT_ACCEPTED` | 간병인이 받은 요청 수락 | `CAREGIVER_ASSIGNMENT` | `MEDIUM` | 불필요 |
| 간병인 배정 시작 | `CAREGIVER_ASSIGNMENT_STARTED` | 간병인이 수락된 배정 시작 | `CAREGIVER_ASSIGNMENT` | `MEDIUM` | 불필요 |
| 간병인 배정 거절 | `CAREGIVER_ASSIGNMENT_REJECTED` | 간병인이 받은 요청 거절 | `CAREGIVER_ASSIGNMENT` | `MEDIUM` | 불필요 |
| 간병인 배정 취소 | `CAREGIVER_ASSIGNMENT_CANCELLED` | 보호자 또는 관리자가 배정 취소 | `CAREGIVER_ASSIGNMENT` | `HIGH` | 필요 |
| 관리자 배정 활성화 | `ADMIN_ACTIVATED_CAREGIVER_ASSIGNMENT` | 관리자가 배정을 진행 상태로 활성화 | `CAREGIVER_ASSIGNMENT` | `HIGH` | 필요 |
| 돌봄 기록 생성 | `CARE_RECORD_CREATED` | 간병인이 일일 돌봄 기록 최초 저장 | `CARE_RECORD` | `MEDIUM` | 불필요 |
| 돌봄 기록 수정 | `CARE_RECORD_UPDATED` | 간병인이 기존 일일 돌봄 기록 수정 | `CARE_RECORD` | `MEDIUM` | 불필요 |
| 돌봄 체크리스트 수정 | `CARE_CHECKLIST_UPDATED` | 간병인이 일일 스케줄 체크리스트 저장·수정 | `CARE_RECORD` | `LOW` | 불필요 |
| 위험 감사 기록 확인 | `AUDIT_RISK_ACKNOWLEDGED` | 관리자가 확인 필요 감사 로그를 확인 처리 | `AUDIT_LOG` | `INFO` | 불필요 |

### 감사 로그에 저장되는 정보

기본적으로 행위자, 대상 식별자, 요청 식별자, IP, user-agent, 발생 시각과 제한된 metadata를 저장합니다. metadata는 allowlist를 통과한 식별자와 상태값만 허용합니다.

현재 허용되는 주요 metadata는 `endpoint`, `success`, 상태 전후 값, 안전한 실패 분류, 각 도메인 ID와 건수입니다. 설문 답변, AI prompt, AI 원문·검토 결과 본문, 비밀번호, token, API key, request body는 저장하지 않습니다.

## 운영 로그

운영 로그는 동일한 `event_type + target_type + target_id` 조합을 하나의 활성 이벤트로 묶습니다. 같은 문제가 반복되면 새 행을 계속 늘리는 대신 발생 횟수와 마지막 발생 시각을 갱신하고, 발생·확인·해결 이력은 `operational_event_occurrences`에 별도로 보존합니다.

| 화면 표시 | event_type | 발생 조건 | 분류 | 심각도 | 실제 대상 | 정상화 시 처리 |
|---|---|---|---|---|---|---|
| AI 생성 실패 | `AI_GENERATION_FAILED` | 관리자 AI 생성 결과가 `GENERATED`가 아님 | `AI` | `HIGH` | `SURVEY_RESPONSE` | 같은 설문 응답의 재시도가 성공하면 `RESOLVED` |
| 알림 전송 실패 | `NOTIFICATION_DELIVERY_FAILED` | 수신자 누락 또는 email provider 호출 실패 | `NOTIFICATION` | `MEDIUM` | `NOTIFICATION` | 전송 또는 재시도가 성공하면 `RESOLVED` |
| 돌봄 기록 위험 감지 | `CARE_RECORD_RISK_DETECTED` | 저장된 돌봄 기록의 `risk_level`이 `HIGH` | `CARE` | `HIGH` | `CARE_RECORD` | 기록 위험도가 `HIGH`가 아니게 갱신되면 `RESOLVED` |

### 운영 로그 상태와 이력

| 값 | 의미 |
|---|---|
| `OPEN` | 아직 관리자가 확인하지 않은 활성 문제 |
| `ACKNOWLEDGED` | 관리자가 문제를 확인했지만 해결되지는 않음 |
| `RESOLVED` | 관리자 처리 또는 정상 재시도로 문제가 해소됨 |
| `EVENT_OCCURRED` | 문제 최초 발생 또는 반복 발생 |
| `EVENT_ACKNOWLEDGED` | 관리자가 확인 처리 |
| `EVENT_RESOLVED` | 관리자가 해결 처리하거나 정상 상태로 복구 |
| `RETRY_SUCCEEDED` | 실패했던 작업의 재시도가 성공해 복구 |

확인된 이벤트가 다시 발생하면 상태는 `OPEN`으로 돌아가며 발생 횟수가 증가합니다. 과거 이력은 삭제되지 않고 상세 이력 조회에서 확인할 수 있습니다.

## 조회 범위

- 감사 로그와 운영 로그 조회·확인·해결 API는 모두 `ADMIN` 전용입니다.
- 감사 로그 화면은 대상, 활동, 위험도, 확인 상태와 시간순으로 조회합니다.
- 운영 로그 화면은 분류, 로그 유형, 심각도, 상태, 기간과 시간순으로 조회합니다.
- 관리자 홈의 미확인 위험 로그 수는 `OPEN` 상태이면서 심각도가 `HIGH` 또는 `CRITICAL`인 운영 로그를 집계합니다.

## 코드 기준 위치

- 감사 이벤트 정의: `backend/app/models/audit_log.py`
- 감사 분류·metadata 제한: `backend/app/services/audit_service.py`
- 운영 이벤트 정의: `backend/app/models/operational_event.py`
- 운영 이벤트 집계·상태 전이: `backend/app/services/operational_event_service.py`
- 관리자 감사 API: `backend/app/api/endpoints/admin_audit_logs.py`
- 관리자 운영 API: `backend/app/api/endpoints/admin_operational_events.py`

