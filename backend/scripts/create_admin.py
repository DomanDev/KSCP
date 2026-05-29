from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy.exc import IntegrityError

from app.db.session import SessionLocal
from app.models.user import UserRole
from app.schemas.user import UserCreate
from app.services.auth_service import AuthService


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Create an explicit ADMIN user.")
    parser.add_argument("--email", default=os.getenv("ADMIN_EMAIL"))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD"))
    parser.add_argument(
        "--promote-existing",
        action="store_true",
        help="Promote an existing user to ADMIN without changing the password.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    if not args.email:
        print("ADMIN_EMAIL or --email is required.", file=sys.stderr)
        return 2
    if not args.password:
        print("ADMIN_PASSWORD or --password is required.", file=sys.stderr)
        return 2
    if len(args.password) < 8:
        print("Admin password must be at least 8 characters.", file=sys.stderr)
        return 2

    normalized_email = AuthService.normalize_email(args.email)

    db = SessionLocal()
    try:
        existing_user = AuthService.get_user_by_email(db, normalized_email)
        if existing_user:
            if existing_user.role == UserRole.ADMIN.value:
                print("Admin user already exists.")
                return 0

            if not args.promote_existing:
                print(
                    "User already exists and was not promoted. "
                    "Re-run with --promote-existing to explicitly promote.",
                    file=sys.stderr,
                )
                return 1

            existing_user.role = UserRole.ADMIN.value
            db.commit()
            print("Existing user promoted to ADMIN.")
            return 0

        admin_user = AuthService.create_user(
            db,
            UserCreate(
                email=normalized_email,
                password=args.password,
                role=UserRole.ADMIN,
            ),
        )
        db.commit()
        db.refresh(admin_user)
        print("Admin user created.")
        return 0
    except IntegrityError:
        db.rollback()
        print("Admin user could not be created because of a conflict.", file=sys.stderr)
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
