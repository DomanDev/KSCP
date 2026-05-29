# Backend Environment Setup

이 문서는 backend local development를 위한 `.env` 설정과 자주 쓰는 PowerShell 명령을 정리합니다.
file name, environment variable name, command는 코드와 맞추기 위해 English 그대로 표기합니다.

## 1. Basic Setup

`backend/.env.example`을 복사해 `backend/.env`를 만듭니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject
Copy-Item backend\.env.example backend\.env
```

규칙:

- `backend/.env`는 commit하지 않습니다.
- local development에는 placeholder 값을 사용합니다.
- real API key, SMTP password, production DB password를 넣지 않습니다.
- demo에도 real patient/health data를 사용하지 않습니다.

## 2. Variables Used By The Backend

아래 변수들은 `backend/.env.example`과 `backend/app/core/config.py` 기준입니다.

### App / CORS

#### `ENVIRONMENT`

- 예시: `dev`
- 용도: local docs 노출 여부 등에 사용합니다.
- `ENVIRONMENT=dev`이면 `/docs`, `/redoc`, `/openapi.json`이 활성화됩니다.

#### `ALLOWED_ORIGINS`

- 예시: `http://localhost:3000,http://127.0.0.1:3000`
- 용도: FastAPI CORS allowed origins 설정입니다.
- 여러 origin은 comma-separated string으로 둡니다.

### Database

#### `DATABASE_URL`

- 예시: `postgresql+psycopg2://postgres:postgres@localhost:5432/co_project_dev`
- 용도: SQLAlchemy database connection string입니다.
- local PostgreSQL database가 먼저 존재해야 합니다.
- production DB password를 문서, issue, PR, chat에 붙여넣지 않습니다.

### Security / Auth

#### `ENCRYPTION_KEY`

- 예시: `dev-only-change-me-32-byte-key!!`
- 용도: 기존 config에서 요구하는 보안 관련 key입니다.
- local placeholder만 사용하고 production secret은 commit하지 않습니다.

#### `HASH_SALT`

- 예시: `dev-only-change-me-hash-salt`
- 용도: 기존 config에서 요구하는 hashing salt입니다.
- local placeholder만 사용합니다.

#### `SECRET_KEY`

- 예시: `dev-only-change-me-jwt-secret`
- 용도: JWT signing secret입니다.
- 반드시 `.env`에서 관리하고 commit하지 않습니다.
- 중요 : 팀 공유/배포 환경에서는 dev-only 예시 값을 그대로 사용하지 말고, 충분히 긴 랜덤 secret으로 교체해야 합니다.

#### `ALGORITHM`

- 현재 `.env` 변수는 아닙니다.
- `backend/app/core/security.py`에서 `ALGORITHM = "HS256"` 코드 상수로 사용합니다.
- 환경변수로 설정하는 값처럼 문서화하거나 `.env`에 추가하지 마십시오.

#### `ACCESS_TOKEN_EXPIRE_MINUTES`

- 예시: `30`
- 용도: access token expiration minutes입니다.
- local demo에서는 기본값 `30`을 사용하면 됩니다.

### AI Provider

#### `AI_PROVIDER`

- 기본값: `placeholder`
- 지원 상태:
  - `placeholder`: safe default, real OpenAI call 없음
  - `openai`: real provider code가 있으나 실제 사용은 opt-in
  - `snowflake`: future-compatible disabled provider
- normal development에서는 `placeholder`를 유지합니다.

#### `AI_MODEL_NAME`

- 예시: `replace-with-provider-model`
- 용도: provider에 전달할 model name입니다.
- placeholder mode에서는 외부 호출이 없으므로 실제 model이 필요하지 않습니다.

#### `AI_PROMPT_VERSION`

- 예시: `care_report_v1`
- 용도: prompt/request contract version입니다.
- provider-neutral request/output 구조를 유지하기 위한 version 값입니다.

#### `AI_PROVIDER_TIMEOUT_SECONDS`

- 예시: `30`
- 용도: provider timeout 설정입니다.
- real provider 사용 시 timeout 기준으로 사용됩니다.

#### `OPENAI_API_KEY`

- 예시: `replace-with-local-openai-key`
- normal tests에는 필요하지 않습니다.
- real OpenAI integration은 비용이 발생할 수 있으므로 팀 승인 후 opt-in으로만 사용합니다.
- real key를 commit하지 않습니다.
- real key를 문서, issue, PR, chat에 붙여넣지 않습니다.

### Email Provider

#### `EMAIL_PROVIDER`

- 기본값: `placeholder`
- 지원 상태:
  - `placeholder`: safe default, real email sending 없음
  - `smtp`, `gmail`, `sendgrid`: 현재 disabled provider로 처리
- normal development에서는 `placeholder`를 유지합니다.

#### `EMAIL_FROM_ADDRESS`

- 예시: `replace-with-local-sender@example.com`
- 용도: future email provider에서 sender address로 사용할 값입니다.
- 현재 placeholder email provider는 real email을 보내지 않습니다.

#### `EMAIL_PROVIDER_TIMEOUT_SECONDS`

- 예시: `30`
- 용도: future email provider timeout 설정입니다.

#### `SMTP_HOST`

- 현재 future placeholder입니다.
- real SMTP provider는 아직 구현되어 있지 않습니다.

#### `SMTP_PORT`

- 예시: `587`
- 현재 future placeholder입니다.

#### `SMTP_USERNAME`

- 현재 future placeholder입니다.
- real credential을 commit하지 않습니다.

#### `SMTP_PASSWORD`

- 현재 future placeholder입니다.
- SMTP password나 app password를 commit하지 않습니다.
- 문서, issue, PR, chat에 붙여넣지 않습니다.

## 3. Placeholder Mode

### AI placeholder

`AI_PROVIDER=placeholder`는 기본값이며 안전합니다.

- OpenAI API를 호출하지 않습니다.
- normal tests에서 external AI call이 발생하지 않습니다.
- pure manual API call로 `GENERATED` AIReport를 만들 수 없습니다.
- `POST /api/admin/ai-reports/{report_id}/generate`는 placeholder provider에서 안전하게 `FAILED`가 될 수 있습니다.
- no-cost full flow는 `tests/test_mvp_happy_path.py`의 fake provider로 확인합니다.

### Email placeholder

`EMAIL_PROVIDER=placeholder`는 기본값이며 안전합니다.

- real email을 보내지 않습니다.
- normal tests에서 external email sending이 발생하지 않습니다.
- notification send endpoint는 placeholder provider로 `SENT` 상태를 만들 수 있지만 실제 발송은 없습니다.

## 4. OpenAI Opt-In

real OpenAI integration은 normal development 흐름이 아닙니다.

규칙:

- `OPENAI_API_KEY`는 normal tests에 필요하지 않습니다.
- real OpenAI call은 비용이 발생할 수 있습니다.
- opt-in test는 팀 승인 후에만 실행합니다.
- real key를 commit하지 않습니다.
- real key를 docs, issue, PR, chat에 붙여넣지 않습니다.
- local `.env`에만 넣고, 사용 후 필요하면 제거합니다.

현재 기본 test suite에서는 real OpenAI integration test가 skip됩니다.

## 5. Email Provider Status

real SMTP/Gmail/SendGrid sending은 아직 구현되어 있지 않습니다.

현재 상태:

- `EMAIL_PROVIDER=placeholder`: 구현됨, real email sending 없음
- `EMAIL_PROVIDER=smtp`: disabled
- `EMAIL_PROVIDER=gmail`: disabled
- `EMAIL_PROVIDER=sendgrid`: disabled

SMTP 변수들은 future provider를 위한 placeholder입니다.
실제 password/app password를 넣거나 commit하지 마십시오.

Email body policy:

- report content 포함 금지
- health detail 포함 금지
- risk level 포함 금지
- recommendations 포함 금지
- diagnosis 포함 금지
- survey answers 포함 금지

현재 safe email body는 결과가 준비되었으니 로그인해서 확인하라는 안내만 포함해야 합니다.

## 6. Database Setup

PostgreSQL database가 먼저 있어야 합니다.

예시 database name:

```text
co_project_dev
```

Migration은 `backend/` directory에서 실행합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic upgrade head
```

현재 기대 head:

```text
11a8b446b0dc (head)
```

확인:

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic current
```

Fixed survey seed:

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\seed_fixed_survey.py
```

Admin user 생성:

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
$env:ADMIN_EMAIL="admin-demo@example.com"
$env:ADMIN_PASSWORD="change-me-admin-password"
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\create_admin.py
```

이미 존재하는 USER를 ADMIN으로 승격해야 하는 경우에만 다음 옵션을 명시적으로 사용합니다.

```powershell
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\create_admin.py --promote-existing
```

## 7. Useful PowerShell Commands

### Copy `.env.example`

```powershell
cd C:\Users\Administrator\Desktop\CoProject
Copy-Item backend\.env.example backend\.env
```

### Install dependencies

```powershell
cd C:\Users\Administrator\Desktop\CoProject
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

### Run migrations

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic upgrade head
```

### Check Alembic current

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic current
```

### Seed survey

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\seed_fixed_survey.py
```

### Create admin

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
$env:ADMIN_EMAIL="admin-demo@example.com"
$env:ADMIN_PASSWORD="change-me-admin-password"
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe scripts\create_admin.py
```

### Run server

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
$env:ENVIRONMENT="dev"
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Run tests

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m pytest tests
```

현재 기대 결과:

```text
158 passed, 1 skipped
```

## 8. Common Mistakes

### Alembic을 잘못된 directory에서 실행

`alembic.ini`는 `backend/`에 있습니다.
다음처럼 `backend/`로 이동한 뒤 실행합니다.

```powershell
cd C:\Users\Administrator\Desktop\CoProject\backend
C:\Users\Administrator\Desktop\CoProject\.venv\Scripts\python.exe -m alembic current
```

### PostgreSQL database를 만들지 않음

`DATABASE_URL`이 가리키는 database가 존재해야 migration이 성공합니다.
예시로 `co_project_dev` database를 먼저 생성해야 합니다.

### `backend/.env`를 commit함

`.env`에는 secret이 들어갈 수 있습니다.
절대 commit하지 않습니다.

### demo에 real API key를 사용함

local demo는 placeholder provider를 기본으로 사용합니다.
real OpenAI key는 팀 승인 후 opt-in 상황에서만 사용합니다.

### placeholder OpenAI가 `GENERATED` report를 만든다고 기대함

`AI_PROVIDER=placeholder`는 real AI generation을 하지 않습니다.
manual API demo에서 generation trigger가 `FAILED`가 되는 것은 정상입니다.
비용 없는 full happy path는 `tests/test_mvp_happy_path.py`로 확인합니다.

### placeholder email이 실제 email을 보낸다고 기대함

`EMAIL_PROVIDER=placeholder`는 real email을 보내지 않습니다.
notification status를 test/demo할 수는 있지만 외부 발송은 없습니다.

### 민감한 sample data를 사용함

local demo에서도 real patient data, real health data, real contact info를 사용하지 않습니다.
