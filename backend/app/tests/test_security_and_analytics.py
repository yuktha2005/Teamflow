from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.tests.conftest import login_as


def test_comment_creation_permissions_enforced(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    proj1 = client.post(
        "/api/v1/projects",
        json={
            "name": "Alpha",
            "manager_id": str(seed_users["pm1"].id),
            "status": "ACTIVE",
            "start_date": date.today().isoformat(),
            "end_date": (date.today() + timedelta(days=15)).isoformat(),
            "developer_ids": [str(seed_users["dev1"].id)],
        },
    ).json()

    login_as(client, "pm1@example.com")
    task = client.post(
        "/api/v1/tasks",
        json={
            "title": "Alpha task",
            "project_id": proj1["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "MEDIUM",
            "due_date": (date.today() + timedelta(days=3)).isoformat(),
        },
    ).json()

    # Unrelated PM2 and unrelated Dev2 cannot read or write comments
    login_as(client, "pm2@example.com")
    assert client.get(f"/api/v1/tasks/{task['id']}/comments").status_code == 403
    assert (
        client.post(
            f"/api/v1/tasks/{task['id']}/comments",
            json={"message": "Sneaky PM comment"},
        ).status_code
        == 403
    )

    login_as(client, "dev2@example.com")
    assert (
        client.post(
            f"/api/v1/tasks/{task['id']}/comments",
            json={"message": "Sneaky Dev comment"},
        ).status_code
        == 403
    )

    # Assigned Dev1 and managing PM1 can comment
    login_as(client, "dev1@example.com")
    assert (
        client.post(
            f"/api/v1/tasks/{task['id']}/comments",
            json={"message": "Working on API integration"},
        ).status_code
        == 201
    )
    login_as(client, "pm1@example.com")
    assert (
        client.post(
            f"/api/v1/tasks/{task['id']}/comments",
            json={"message": "Thanks, ping me when ready for review"},
        ).status_code
        == 201
    )


def test_project_pulse_health_labels(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    proj = client.post(
        "/api/v1/projects",
        json={
            "name": "Pulse Check Project",
            "manager_id": str(seed_users["pm1"].id),
            "status": "ACTIVE",
            "start_date": (date.today() - timedelta(days=10)).isoformat(),
            "end_date": (date.today() + timedelta(days=30)).isoformat(),
            "developer_ids": [str(seed_users["dev1"].id)],
        },
    ).json()
    assert proj["pulse"]["health_label"] == "On Track"

    # Add 1 overdue task -> At Risk
    login_as(client, "pm1@example.com")
    client.post(
        "/api/v1/tasks",
        json={
            "title": "Overdue task 1",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "MEDIUM",
            "due_date": (date.today() - timedelta(days=2)).isoformat(),
        },
    )
    p_at_risk = client.get(f"/api/v1/projects/{proj['id']}").json()
    assert p_at_risk["pulse"]["overdue_tasks"] == 1
    assert p_at_risk["pulse"]["health_label"] in ("At Risk", "Critical")

    # Add 2nd overdue CRITICAL task -> Critical
    client.post(
        "/api/v1/tasks",
        json={
            "title": "Overdue critical task",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "CRITICAL",
            "due_date": (date.today() - timedelta(days=1)).isoformat(),
        },
    )
    p_critical = client.get(f"/api/v1/projects/{proj['id']}").json()
    assert p_critical["pulse"]["overdue_tasks"] == 2
    assert p_critical["pulse"]["health_label"] == "Critical"


def test_pagination_filtering_and_deactivated_user_blocked(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    # Paginate users with page_size=2
    page1 = client.get("/api/v1/users?page=1&page_size=2")
    assert page1.status_code == 200
    body = page1.json()
    assert body["total"] == 5
    assert len(body["items"]) == 2
    assert body["total_pages"] == 3

    # Deactivate dev2 and verify login is blocked
    dev2_id = str(seed_users["dev2"].id)
    deact = client.patch(f"/api/v1/users/{dev2_id}", json={"is_active": False})
    assert deact.status_code == 200
    assert deact.json()["is_active"] is False

    client.post("/api/v1/auth/logout")
    login_attempt = client.post(
        "/api/v1/auth/login",
        json={"email": "dev2@example.com", "password": "Password123!"},
    )
    assert login_attempt.status_code == 403

