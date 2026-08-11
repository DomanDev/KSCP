from __future__ import annotations

from typing import Any

from app.schemas.ai_report import AI_REPORT_OUTPUT_FORMAT


class AIReportRequestBuilder:
    REQUEST_VERSION = "ai_report_request_v1"
    TASK = "generate_structured_care_report"
    DISCLAIMER_REQUIREMENT = (
        "The result is AI-generated and requires admin review before any user access."
    )
    SAFETY_POLICY = {
        "no_diagnosis": True,
        "no_emergency_triage": True,
        "requires_admin_review": True,
        "do_not_include_unprovided_personal_identifiers": True,
        "do_not_claim_clinical_certainty": True,
    }

    @staticmethod
    def build_request(
        sanitized_input: dict[str, Any],
        *,
        prompt_version: str = "care_report_v1",
        locale: str = "ko-KR",
    ) -> dict[str, Any]:
        safe_data = AIReportRequestBuilder._safe_input(sanitized_input)
        
        # 2단계 스케줄 생성을 위해 입력 데이터를 공통 틀(Anchor)과 특이 데이터(Custom)로 구조화 분리
        structured_input = AIReportRequestBuilder._structure_common_and_specific_data(safe_data)

        return {
            "request_version": AIReportRequestBuilder.REQUEST_VERSION,
            "task": AIReportRequestBuilder.TASK,
            "prompt_version": prompt_version,
            "locale": locale,
            "input": structured_input,
            "output_contract": AIReportRequestBuilder.output_contract(),
            "safety_policy": AIReportRequestBuilder.SAFETY_POLICY,
        }

    @staticmethod
    def output_contract() -> dict[str, Any]:
        return {
            "format": AI_REPORT_OUTPUT_FORMAT,
            "required_fields": [
                "format",
                "weeklySchedule",
                "vipPlan",
            ],
            "disclaimer_requirement": AIReportRequestBuilder.DISCLAIMER_REQUIREMENT,
        }

    @staticmethod
    def _safe_input(sanitized_input: dict[str, Any]) -> dict[str, Any]:
        allowed_keys = {
            # 기존 키값 및 환자 식별값 추가
            "patient_id",
            "input_version",
            "survey_response_id",
            "survey_id",
            "answer_count",
            "answer_keys",
            "question_count",
            "question_type_counts",
            "normalized_answers",
            "excluded_fields",

            # 실무에 필요한 키값
            "profile",
            "adl",
            "iadl",
            "meds_text",
            "treatments",
            "routine",
            "behavior",
            "clean_notes",
            "diseasePrecaution",
            "unexpectedManual",
            "foodPreference",
            "sleepPatternDetail",
            "schedule_type_ids",
        }
        return {
            key: sanitized_input[key]
            for key in sorted(allowed_keys)
            if key in sanitized_input
        }

    @staticmethod
    def _structure_common_and_specific_data(safe_data: dict[str, Any]) -> dict[str, Any]:
        """입력 데이터를 1단계 공통 뼈대(Anchor)와 2단계 특이 맞춤 데이터로 카테고리화"""
        
        # 1단계: 공통 뼈대 구성 데이터 (기상, 식사, 수면, 기본 루틴 등)
        common_anchor_keys = {"routine", "clean_notes", "profile"}
        
        # 2단계: 개별 특이 맞춤 데이터 (질병 주의, 복약, 선호도, 돌발 매뉴얼, 행동 양상 등)
        specific_custom_keys = {
            "adl", "iadl", "meds_text", "treatments", 
            "behavior", "diseasePrecaution", "unexpectedManual", 
            "foodPreference", "sleepPatternDetail"
        }

        common_anchor_data = {
            k: safe_data[k] for k in common_anchor_keys if k in safe_data
        }
        specific_custom_data = {
            k: safe_data[k] for k in specific_custom_keys if k in safe_data
        }

        # 기존 필드 구조를 유지하면서 AI가 명확히 인지할 수 있도록 분류 객체 포함
        result = dict(safe_data)
        result["common_anchor_data"] = common_anchor_data
        result["specific_custom_data"] = specific_custom_data
        return result