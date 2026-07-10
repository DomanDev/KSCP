# Generated and Runtime Artifacts

These files and directories should not be committed to version control.

Safe removal candidates after confirming no local-only work is stored inside them:

- `.venv/`
- `project/`
- `backend/.pytest_cache/`
- `__pycache__/`
- `*.pyc`
- `backend/.env`

Use `backend/.env.example` as the committed template for local environment setup.

