import os
from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.engine import make_url
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.core.security import hash_password
from app.database.base import Base
from app.database.connection import get_db
from app.main import create_app
from app.models.user import User, UserRole


def _resolve_test_db_url() -> str:
    settings = get_settings()
    test_url = os.getenv("TEST_DATABASE_URL") or settings.TEST_DATABASE_URL
    if not test_url:
        url_obj = make_url(settings.DATABASE_URL)
        db_name = url_obj.database or "teamflow"
        if not db_name.endswith("_test"):
            test_url = str(url_obj.set(database=f"{db_name}_test"))
        else:
            test_url = settings.DATABASE_URL

    if test_url == settings.DATABASE_URL and "_test" not in test_url:
        raise RuntimeError(
            "Refusing to run destructive tests against primary DATABASE_URL. Configure TEST_DATABASE_URL."
        )
    return test_url


TEST_DATABASE_URL = _resolve_test_db_url()


def _ensure_test_database_exists(url_str: str) -> None:
    url_obj = make_url(url_str)
    target_db = url_obj.database
    admin_url = url_obj.set(database="postgres")
    admin_engine = create_engine(admin_url, isolation_level="AUTOCOMMIT", future=True)
    try:
        with admin_engine.connect() as conn:
            exists = conn.execute(
                text("SELECT 1 FROM pg_database WHERE datname = :name"),
                {"name": target_db},
            ).scalar()
            if not exists:
                conn.execute(text(f'CREATE DATABASE "{target_db}"'))
    finally:
        admin_engine.dispose()


_ensure_test_database_exists(TEST_DATABASE_URL)

test_engine = create_engine(TEST_DATABASE_URL, pool_pre_ping=True, future=True)
TestingSessionLocal = sessionmaker(
    bind=test_engine,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,
    class_=Session,
)


@pytest.fixture(autouse=True)
def reset_database() -> Generator[None, None, None]:
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    yield
    Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    app = create_app()

    def override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def seed_users(db_session: Session) -> dict[str, User]:
    users = {
        "admin": User(
            full_name="Alice Admin",
            email="admin@example.com",
            password_hash=hash_password("Password123!"),
            role=UserRole.ADMIN,
            is_active=True,
        ),
        "pm1": User(
            full_name="Bob Manager",
            email="pm1@example.com",
            password_hash=hash_password("Password123!"),
            role=UserRole.PROJECT_MANAGER,
            is_active=True,
        ),
        "pm2": User(
            full_name="Carol Manager",
            email="pm2@example.com",
            password_hash=hash_password("Password123!"),
            role=UserRole.PROJECT_MANAGER,
            is_active=True,
        ),
        "dev1": User(
            full_name="Dave Developer",
            email="dev1@example.com",
            password_hash=hash_password("Password123!"),
            role=UserRole.DEVELOPER,
            is_active=True,
        ),
        "dev2": User(
            full_name="Eve Developer",
            email="dev2@example.com",
            password_hash=hash_password("Password123!"),
            role=UserRole.DEVELOPER,
            is_active=True,
        ),
    }
    db_session.add_all(users.values())
    db_session.commit()
    for user in users.values():
        db_session.refresh(user)
    return users


def login_as(client: TestClient, email: str, password: str = "Password123!") -> None:
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text

