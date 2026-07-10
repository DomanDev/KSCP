# Care Schedule Deferred Design

이 메모는 `스케줄` 탭을 바로 구현하지 않고 보류하기 위한 정리입니다. 현재 관리자 화면 예시는 케어코디네이터/간병인 쪽 `내 스케줄` 흐름과 강하게 연결되어 있으므로, 한쪽 화면만 먼저 만들면 나중에 데이터 계약이 흔들릴 수 있습니다.

## 현재 확정된 기반

- `caregivers`: 케어기버 프로필과 가능 서비스/지역/시간대
- `caregiver_assignments`: 환자와 케어기버의 배정 관계
- 관리자 `배정 관리`는 `caregiver_assignments`를 기준으로 1차 구현

`CaregiverAssignment`는 “누가 어떤 환자에게 배정되었는가”를 나타냅니다. 실제 방문 일정, 체크인/체크아웃, 청구 기준은 별도 schedule 계층으로 분리하는 편이 안전합니다.

## 보류하는 이유

- 간병인/케어코디네이터의 `내 스케줄` 화면이 아직 확정되지 않았습니다.
- 스케줄의 `check-in`, `check-out`은 관리자 조회가 아니라 현장 실행 기록에 가깝습니다.
- `오늘의 체크리스트`, `돌봄 기록`, `청구`, `매출`과 이어질 가능성이 큽니다.
- 지금 임시 table이나 mock 계약을 만들면 후속 화면에서 재작업 가능성이 높습니다.

## 이후 권장 모델 방향

후속 구현에서는 대략 다음 흐름을 기준으로 검토합니다.

```text
CaregiverAssignment
  -> CareSchedule
      -> visit date/time
      -> check-in/check-out
      -> visit status
      -> care records
      -> billing source
```

`CareSchedule` 후보 필드는 다음 정도로 시작할 수 있습니다.

- `id`
- `assignment_id`
- `patient_id`
- `caregiver_id`
- `scheduled_start_at`
- `scheduled_end_at`
- `checked_in_at`
- `checked_out_at`
- `status`
- `memo`
- `created_at`
- `updated_at`

## 현재 구현하지 않는 것

- 스케줄 table 생성
- check-in/check-out API
- 스케줄/청구 count 계산
- 야간/주말 할증
- 청구/매출 연동

## 다음에 다시 볼 기준

간병인 또는 케어코디네이터 페이지의 `내 스케줄` 화면이 확정되면, 그 화면과 관리자 `스케줄` 탭이 같은 backend contract를 쓰도록 설계합니다. 그 전까지는 관리자 `배정 관리`에서 `CaregiverAssignment` 상태와 케어기버 변경만 다룹니다.
