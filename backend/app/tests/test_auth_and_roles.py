from fastapi.testclient import TestClient

from app.core.config import get_settings
from app.tests.conftest import login_as


def test_successful_user_login_and_me(client: TestClient, seed_users):
    settings = get_settings()
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "Password123!"},
    )
    assert response.status_code == 200
    data = response.json()
    assert data["user"]["email"] == "admin@example.com"
    assert data["user"]["role"] == "ADMIN"
    assert "password_hash" not in data["user"]
    assert settings.COOKIE_NAME in response.cookies

    me_res = client.get("/api/v1/auth/me")
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "admin@example.com"


def test_invalid_login_credentials(client: TestClient, seed_users):
    response = client.post(
        "/api/v1/auth/login",
        json={"email": "admin@example.com", "password": "WrongPassword99"},
    )
    assert response.status_code == 401
    assert "detail" in response.json()


def test_unauthorized_access_without_jwt(client: TestClient):
    for path in [
        "/api/v1/auth/me",
        "/api/v1/users",
        "/api/v1/projects",
        "/api/v1/tasks",
        "/api/v1/dashboard/summary",
        "/api/v1/reviews",
    ]:
        res = client.get(path)
        assert res.status_code == 401, f"Expected 401 for {path}, got {res.status_code}"


def test_public_registration_always_creates_developer(client: TestClient):
    res = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Malicious Escalation",
            "email": "attacker@example.com",
            "password": "Password123!",
            "role": "ADMIN",
        },
    )
    assert res.status_code == 201
    data = res.json()
    assert data["user"]["role"] == "DEVELOPER"


def test_role_based_authorization_enforced(client: TestClient, seed_users):
    login_as(client, "dev1@example.com")

    # Developer cannot list/create users, create projects, view reviews, or view workload
    assert client.get("/api/v1/users").status_code == 403
    assert client.get("/api/v1/reviews").status_code == 403
    assert client.get("/api/v1/dashboard/workload").status_code == 403
    assert (
        client.post(
            "/api/v1/projects",
            json={
                "name": "Unauthorized Project",
                "manager_id": str(seed_users["pm1"].id),
                "start_date": "2026-12-01",
                "end_date": "2026-12-30",
            },
        ).status_code
        == 403
    )

    # Project Manager also cannot manage users or create projects
    login_as(client, "pm1@example.com")
    assert client.get("/api/v1/users").status_code == 403
    assert (
        client.post(
            "/api/v1/projects",
            json={
                "name": "PM Created Project",
                "manager_id": str(seed_users["pm1"].id),
                "start_date": "2026-12-01",
                "end_date": "2026-12-30",
            },
        ).status_code
        == 403
    )

