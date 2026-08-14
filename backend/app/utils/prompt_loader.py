from pathlib import Path

# key: schedule_type_ids 조합, value: prompts 폴더 내 파일명
PROMPT_FILE_MAP: dict[frozenset[str], str] = {
    frozenset(["comprehensive"]): "basic_prompt.txt",
    frozenset(["cognitive"]): "cognitive_prompt.txt",
    frozenset(["functional"]): "rehabilitation_prompt.txt",
    frozenset(["comprehensive", "cognitive"]): "basic+cognitive.txt",
    frozenset(["comprehensive", "functional"]): "basic+rehabilitation.txt",
    frozenset(["cognitive", "functional"]): "cognitive+rehabilitation.txt",
    frozenset(["comprehensive", "cognitive", "functional"]): "basic+cognitive+rehabilitation.txt",
}

# schedule_type_ids 값 -> 프론트에 보이는 한글 라벨
TYPE_LABELS: dict[str, str] = {
    "comprehensive": "기본 돌봄형",
    "cognitive": "인지·정서 안정형",
    "functional": "기능 회복·활동 유지형",
}

DEFAULT_PROMPT_FILE = "basic_prompt.txt"


def load_prompt_by_types(schedule_type_ids: list[str] | None) -> str:
    """
    선택된 스케줄 유형(schedule_type_ids)에 따라 적절한 프롬프트 파일을 선택하여 로드합니다.
    파일 내 {schedule_types_text} 플레이스홀더를 실제 선택된 유형의 한글 이름으로 치환합니다.
    """
    prompts_dir = Path(__file__).resolve().parent.parent / "prompts"

    if not schedule_type_ids:
        filename = DEFAULT_PROMPT_FILE
        schedule_types_text = TYPE_LABELS["comprehensive"]
    else:
        key = frozenset(schedule_type_ids)
        filename = PROMPT_FILE_MAP.get(key)
        if filename is None:
            raise ValueError(
                f"정의되지 않은 schedule_type_ids 조합입니다: {schedule_type_ids}"
            )
        schedule_types_text = ", ".join(
            TYPE_LABELS.get(t, t) for t in schedule_type_ids
        )

    prompt_path = prompts_dir / filename

    if not prompt_path.is_file():
        raise FileNotFoundError(f"Prompt file not found: {prompt_path}")

    template = prompt_path.read_text(encoding="utf-8")
    # format() 대신 replace()를 사용해, 프롬프트 안에 다른 중괄호가 있어도 안전하게 동작하도록 함
    return template.replace("{schedule_types_text}", schedule_types_text)