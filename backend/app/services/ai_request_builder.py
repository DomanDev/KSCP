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
        return {
            "request_version": AIReportRequestBuilder.REQUEST_VERSION,
            "task": AIReportRequestBuilder.TASK,
            "prompt_version": prompt_version,
            "locale": locale,
            "input": AIReportRequestBuilder._safe_input(sanitized_input),
            "output_contract": AIReportRequestBuilder.output_contract(),
            "safety_policy": AIReportRequestBuilder.SAFETY_POLICY,
        }

    @staticmethod
    def output_contract() -> dict[str, Any]:
        return {
            "format": AI_REPORT_OUTPUT_FORMAT,
            "required_fields": [
                "format",
                "summary",
                "risk_level",
                "care_needs",
                "recommendations",
                "next_steps",
                "disclaimer",
            ],
            "risk_level_values": [
                "low",
                "medium",
                "high",
                "unknown",
            ],
            "recommendations_type": "list[string]",
            "next_steps_type": "list[string]",
            "disclaimer_requirement": (
                AIReportRequestBuilder.DISCLAIMER_REQUIREMENT
            ),
        }

    @staticmethod
    def _safe_input(sanitized_input: dict[str, Any]) -> dict[str, Any]:
        allowed_keys = {
            #기존 키값
            "input_version",
            "survey_response_id",
            "survey_id",
            "answer_count",
            "answer_keys",
            "question_count",
            "question_type_counts",
            "normalized_answers",
            "excluded_fields",

            #실무에 필요한 키값
            "profile",
            "adl",
            "iadl",
            "meds_text",
            "treatments",
            "routine",
            "behavior",
            "clean_notes"
        }
        return {
            key: sanitized_input[key]
            for key in sorted(allowed_keys)
            if key in sanitized_input
        }
