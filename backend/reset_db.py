"""Deprecated database reset helper.

Database schema changes must go through Alembic migrations. This file is kept
temporarily so old local commands fail safely instead of dropping tables.
"""

raise SystemExit(
    "reset_db.py is disabled. Use Alembic migrations instead: "
    "alembic revision --autogenerate -m \"message\" and alembic upgrade head."
)

