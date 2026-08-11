from pathlib import Path

def load_prompt_by_types(schedule_type_ids: list[str] | None) -> str:
    """
    선택된 스케줄 유형(schedule_type_ids)에 따라 적절한 프롬프트 파일을 선택하여 로드합니다.
    """
    prompts_dir = Path(__file__).resolve().parent.parent / "prompts"
    
    if not schedule_type_ids:
        filename = "basic_prompt.txt"
    elif "functional" in schedule_type_ids:  
        filename = "rehabilitation_prompt.txt"
    elif "cognitive" in schedule_type_ids:   
        filename = "cognitive_prompt.txt"
    elif "comprehensive" in schedule_type_ids:  
        filename = "basic_prompt.txt"
    else:
        filename = "basic_prompt.txt"
        
    prompt_path = prompts_dir / filename
    
    if not prompt_path.is_file():
        raise FileNotFoundError(f"Prompt file not found: {prompt_path}")
        
    return prompt_path.read_text(encoding="utf-8")