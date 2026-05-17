# API Spec

## 설문 시작
POST /api/surveys/start

Request
{
  "name": "홍길동",
  "email": "test@example.com"
}

Response
{
  "sessionId": "uuid",
  "status": "started"
}

## 설문 제출
POST /api/surveys/submit

Request
{
  "sessionId": "uuid",
  "answers": [
    {
      "questionId": "q1",
      "answer": "yes"
    }
  ]
}

Response
{
  "resultId": "uuid",
  "status": "analyzing"
}
