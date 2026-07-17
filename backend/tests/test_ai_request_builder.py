from app.schemas.ai_report import AI_REPORT_OUTPUT_FORMAT
from app.services.ai_request_builder import AIReportRequestBuilder


def sanitized_input() -> dict:
    return {
        "input_version": "survey_response_ai_input_v1",
        "survey_response_id": "response-id",
        "survey_id": "survey-id",
        "answer_count": 2,
        "answer_keys": ["care_needed_reason", "mobility_level"],
        "question_count": 2,
        "question_type_counts": {"SINGLE_CHOICE": 1, "TEXTAREA": 1},
        "normalized_answers": {"mobility_level": "needs_support"},
        "excluded_fields": ["care_needed_reason"],
        "raw_answers": {"care_needed_reason": "Sensitive free text"},
        "email": "user@example.com",
        "api_key": "secret",
        "messages": [{"role": "user", "content": "provider-specific"}],
        "clean_notes": "sanitized note",
        "diseasePrecaution": "avoid unsupervised walking",
        "unexpectedManual": "use the agreed calming routine",
        "foodPreference": "soft food preferred",
        "sleepPatternDetail": "dim lights before bedtime",
    }


def test_request_builder_creates_provider_neutral_request() -> None:
    request = AIReportRequestBuilder.build_request(
        sanitized_input(),
        prompt_version="care_report_v1",
    )

    assert request["request_version"] == "ai_report_request_v1"
    assert request["task"] == "generate_structured_care_report"
    assert request["prompt_version"] == "care_report_v1"
    assert request["output_contract"]["format"] == AI_REPORT_OUTPUT_FORMAT
    assert request["output_contract"]["required_fields"] == [
        "format",
        "weeklySchedule",
        "vipPlan",
    ]
    assert request["safety_policy"]["requires_admin_review"] is True


def test_request_builder_drops_sensitive_and_provider_specific_fields() -> None:
    request = AIReportRequestBuilder.build_request(sanitized_input())
    safe_input = request["input"]

    assert safe_input["normalized_answers"] == {"mobility_level": "needs_support"}
    assert safe_input["excluded_fields"] == ["care_needed_reason"]
    assert "raw_answers" not in safe_input
    assert "email" not in safe_input
    assert "api_key" not in safe_input
    assert "messages" not in safe_input
    assert safe_input["clean_notes"] == "sanitized note"
    assert safe_input["diseasePrecaution"] == "avoid unsupervised walking"
    assert safe_input["unexpectedManual"] == "use the agreed calming routine"
    assert safe_input["foodPreference"] == "soft food preferred"
    assert safe_input["sleepPatternDetail"] == "dim lights before bedtime"
    assert "Sensitive free text" not in str(request)
    assert "user@example.com" not in str(request)


def test_request_builder_does_not_create_openai_messages() -> None:
    request = AIReportRequestBuilder.build_request(sanitized_input())

    assert "messages" not in request
    assert "system" not in request
    assert "user" not in request


def test_output_contract_requires_structured_report_fields() -> None:
    contract = AIReportRequestBuilder.output_contract()

    assert contract["required_fields"] == [
        "format",
        "weeklySchedule",
        "vipPlan",
    ]
    assert "admin review" in contract["disclaimer_requirement"].lower()
