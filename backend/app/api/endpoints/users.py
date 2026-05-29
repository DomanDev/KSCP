from fastapi import APIRouter, HTTPException, status

router = APIRouter()


@router.post("/start", status_code=status.HTTP_410_GONE)
def legacy_register_user_disabled() -> None:
    raise HTTPException(
        status_code=status.HTTP_410_GONE,
        detail="Legacy registration endpoint is disabled. Use /api/auth/register.",
    )
