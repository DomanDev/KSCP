import pytest

from app.utils.prompt_loader import load_prompt_by_types


def test_prompt_loader_defaults_to_comprehensive_prompt() -> None:
    prompt = load_prompt_by_types(None)

    assert "균형 돌봄형" in prompt
    assert "{schedule_types_text}" not in prompt


def test_prompt_loader_combines_all_selected_types() -> None:
    prompt = load_prompt_by_types(
        ["cognitive", "functional"]
    )

    assert "정서·인지 활동형, 건강·재활 중심형" in prompt
    assert "정서 케어 및 인지 건강 코디네이터" in prompt
    assert "기능 회복 및 웰에이징 재활 코디네이터" in prompt
    assert "공통 안전 규칙을 우선" in prompt
    assert "{schedule_types_text}" not in prompt


def test_prompt_loader_rejects_unknown_type() -> None:
    with pytest.raises(
        ValueError,
        match="Unsupported care schedule type.",
    ):
        load_prompt_by_types(["unknown"])
