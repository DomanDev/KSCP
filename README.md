# KSCP
한국IT직업전문학교-SIERRA 산학협력프로젝트

-------------------------------------------------------------
[Branch 구조]

1. main
-최종 안정본만 들어감.
-발표 직전이나 데모 가능한 상태만 유지.

2. develop
-통합 개발 브랜치.
-각자 작업한 기능을 먼저 여기로 모음.

3. feat/...
-개인 작업 브랜치.
-각자 자기 기능 끝나면 develop 으로 PR

-------------------------------------------------------------
[develop Branch 구조]

frontend/ : Next.js TypeScript 프론트엔드

backend/  : FastAPI 백엔드

ai/       : GPT API, AI 분석 로직, 프롬프트, 모델 관련 코드

db/       : PostgreSQL ERD, SQL, 마이그레이션

docs/     : API 명세, 화면 흐름, 회의록, 기능 정의

.github/  : PR 템플릿, 이슈 템플릿

-------------------------------------------------------------
[작업방법]

develop에서 새 브랜치 생성

→ feat/기능명에서 작업

→ GitHub에 push

→ Pull Request 생성

→ develop으로 merge

→ 발표/배포 시점에 develop을 main으로 merge
