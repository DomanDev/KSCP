import pytest

from app.utils.prompt_loader import load_prompt_by_types


def test_prompt_loader_defaults_to_comprehensive_prompt() -> None:
    prompt = load_prompt_by_types(None)

    assert "기본 돌봄형" in prompt
    assert "{schedule_types_text}" not in prompt


def test_prompt_loader_combines_all_selected_types() -> None:
    prompt = load_prompt_by_types(
        ["cognitive", "functional"]
    )

    assert "인지·정서 안정형, 기능 회복·활동 유지형" in prompt
    assert "기능 회복 및 정서·인지 케어 코디네이터" in prompt
    assert "{schedule_types_text}" not in prompt


def test_prompt_loader_rejects_unknown_type() -> None:
    with pytest.raises(
        ValueError,
        match="정의되지 않은 schedule_type_ids 조합",
    ):
        load_prompt_by_types(["unknown"])
