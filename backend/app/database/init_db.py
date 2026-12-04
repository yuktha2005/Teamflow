"""Ensure the configured PostgreSQL database exists before running migrations."""

from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url

from app.core.config import get_settings


def ensure_database_exists(database_url: str | None = None) -> str:
    url_str = database_url or get_settings().DATABASE_URL
    url_obj = make_url(url_str)
    target_db = url_obj.database
    if not target_db:
        raise ValueError("DATABASE_URL must include a database name.")

    admin_url = url_obj.set(database="postgres")
    engine = create_engine(admin_url, isolation_level="AUTOCOMMIT", future=True)
    try:
        with engine.connect() as conn:
            exists = conn.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": target_db},
            ).scalar()
            if not exists:
                conn.execute(text(f'CREATE DATABASE "{target_db}"'))
                return f"created:{target_db}"
            return f"exists:{target_db}"
    finally:
        engine.dispose()


if __name__ == "__main__":
    print(ensure_database_exists())

