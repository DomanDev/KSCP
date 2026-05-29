from app.services.auth_service import AuthService


def test_normalize_email_strips_and_lowercases() -> None:
    assert AuthService.normalize_email("  USER@Example.COM  ") == "user@example.com"


def test_password_hash_is_not_plain_text_and_verifies() -> None:
    password = "safe-password-123"

    password_hash = AuthService.hash_password(password)

    assert password_hash != password
    assert AuthService.verify_password(password, password_hash)
    assert not AuthService.verify_password("wrong-password", password_hash)
