from openai import AsyncOpenAI
import json
from tenacity import retry, wait_exponential, stop_after_attempt
from app.core.config import settings

client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

@retry(wait=wait_exponential(multiplier=1, min=2, max=10), stop=stop_after_attempt(3))
async def generate_care_plan_content(safe_data: dict) -> str:
    system_prompt = """
    당신은 전문적이고 공감 능력이 뛰어난 기능의학 영양 상담사입니다.
    제공된 환자의 건강 설문 데이터를 분석하여 맞춤형 라이프스타일 및 영양 관리 계획을 마크다운(Markdown) 형식으로 작성하세요.
    
    [필수 규칙]
    1. 절대로 특정 질병을 확정적으로 '진단'하지 마세요.
    2. 응답의 가장 마지막 줄에 반드시 "본 플랜은 의료적 진단을 대체할 수 없으며 참고용입니다."를 포함하세요.
    """
    
    response = await client.chat.completions.create(
        model="gpt-4o",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"다음 설문 데이터를 분석해 주세요:\n{json.dumps(safe_data, ensure_ascii=False)}"}
        ],
        temperature=0.7,
        max_tokens=1500
    )
    return response.choices[0].message.content