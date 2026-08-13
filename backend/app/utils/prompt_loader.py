from pathlib import Path


PROMPT_FILE_BY_TYPE = {
    "comprehensive": "basic_prompt.txt",
    "cognitive": "cognitive_prompt.txt",
    "functional": "rehabilitation_prompt.txt",
}

PROMPT_LABEL_BY_TYPE = {
    "comprehensive": "균형 돌봄형",
    "cognitive": "정서·인지 활동형",
    "functional": "건강·재활 중심형",
}

MULTI_TYPE_PRIORITY_NOTICE = (
    "여러 집중 유형이 선택되었습니다. 아래 유형별 지침을 균형 있게 반영하되, "
    "비의료적 생활 보조와 안전 규칙이 충돌하는 경우 공통 안전 규칙을 우선하십시오."
)


def normalize_schedule_type_ids(
    schedule_type_ids: list[str] | None,
) -> list[str]:
    normalized = schedule_type_ids or ["comprehensive"]
    unique_values = list(dict.fromkeys(normalized))
    invalid_values = [
        value
        for value in unique_values
        if value not in PROMPT_FILE_BY_TYPE
    ]
    if invalid_values:
        raise ValueError("Unsupported care schedule type.")
    return unique_values


def load_prompt_by_types(
    schedule_type_ids: list[str] | None,
) -> str:
    """Load every selected prompt without silently dropping a selected type."""
    selected_types = normalize_schedule_type_ids(schedule_type_ids)
    prompts_dir = Path(__file__).resolve().parent.parent / "prompts"
    selected_labels = ", ".join(
        PROMPT_LABEL_BY_TYPE[type_id]
        for type_id in selected_types
    )

    prompt_sections: list[str] = []
    if len(selected_types) > 1:
        prompt_sections.append(MULTI_TYPE_PRIORITY_NOTICE)

    for type_id in selected_types:
        prompt_path = prompts_dir / PROMPT_FILE_BY_TYPE[type_id]
        if not prompt_path.is_file():
            raise FileNotFoundError(f"Prompt file not found: {prompt_path}")
        prompt_sections.append(
            prompt_path.read_text(encoding="utf-8").replace(
                "{schedule_types_text}",
                selected_labels,
            )
        )

    return "\n\n".join(prompt_sections)
