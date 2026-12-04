from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.tests.conftest import login_as


def _create_sample_project(client: TestClient, manager_id: str, dev_ids: list[str], name: str = "Core API"):
    today = date.today()
    return client.post(
        "/api/v1/projects",
        json={
            "name": name,
            "description": "Production platform project",
            "manager_id": manager_id,
            "status": "ACTIVE",
            "start_date": today.isoformat(),
            "end_date": (today + timedelta(days=30)).isoformat(),
            "developer_ids": dev_ids,
        },
    )


def test_admin_project_creation_and_member_assignment(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    res = _create_sample_project(
        client,
        manager_id=str(seed_users["pm1"].id),
        dev_ids=[str(seed_users["dev1"].id), str(seed_users["dev2"].id)],
    )
    assert res.status_code == 201
    project = res.json()
    assert project["name"] == "Core API"
    assert project["manager_id"] == str(seed_users["pm1"].id)
    assert project["member_count"] == 2
    assert len(project["members"]) == 2
    assert project["pulse"]["health_label"] == "On Track"


def test_project_manager_access_restrictions(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    p1_res = _create_sample_project(
        client, str(seed_users["pm1"].id), [str(seed_users["dev1"].id)], name="PM1 Project"
    )
    p2_res = _create_sample_project(
        client, str(seed_users["pm2"].id), [str(seed_users["dev2"].id)], name="PM2 Project"
    )
    p1_id = p1_res.json()["id"]
    p2_id = p2_res.json()["id"]

    login_as(client, "pm1@example.com")
    list_res = client.get("/api/v1/projects")
    assert list_res.status_code == 200
    project_ids = [p["id"] for p in list_res.json()["items"]]
    assert p1_id in project_ids
    assert p2_id not in project_ids

    # PM1 cannot view PM2's project or create tasks in it
    assert client.get(f"/api/v1/projects/{p2_id}").status_code == 403
    task_res = client.post(
        "/api/v1/tasks",
        json={
            "title": "Cross-PM injection",
            "project_id": p2_id,
            "assigned_to": str(seed_users["dev2"].id),
            "priority": "HIGH",
            "due_date": (date.today() + timedelta(days=5)).isoformat(),
        },
    )
    assert task_res.status_code == 403


def test_task_creation_assignment_and_membership_validation(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    proj = _create_sample_project(
        client, str(seed_users["pm1"].id), [str(seed_users["dev1"].id)]
    ).json()

    login_as(client, "pm1@example.com")
    # Assigning to dev2 (not a member of project) must fail
    bad_assign = client.post(
        "/api/v1/tasks",
        json={
            "title": "Unassigned member task",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev2"].id),
            "priority": "MEDIUM",
            "due_date": (date.today() + timedelta(days=4)).isoformat(),
        },
    )
    assert bad_assign.status_code == 400

    # Assigning to dev1 (project member) succeeds
    ok_assign = client.post(
        "/api/v1/tasks",
        json={
            "title": "Implement JWT middleware",
            "description": "Validate HTTP-only cookies",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "CRITICAL",
            "start_date": date.today().isoformat(),
            "due_date": (date.today() + timedelta(days=4)).isoformat(),
        },
    )
    assert ok_assign.status_code == 201
    task = ok_assign.json()
    assert task["status"] == "PENDING"
    assert task["priority"] == "CRITICAL"
    assert task["assigned_to"] == str(seed_users["dev1"].id)


def test_developer_task_ownership_idor_protection(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    proj = _create_sample_project(
        client,
        str(seed_users["pm1"].id),
        [str(seed_users["dev1"].id), str(seed_users["dev2"].id)],
    ).json()

    login_as(client, "pm1@example.com")
    task_id = client.post(
        "/api/v1/tasks",
        json={
            "title": "Dev1 Private Task",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "HIGH",
            "due_date": (date.today() + timedelta(days=3)).isoformat(),
        },
    ).json()["id"]

    # Dev2 tries to access, update status, or comment on Dev1's task by ID
    login_as(client, "dev2@example.com")
    assert client.get(f"/api/v1/tasks/{task_id}").status_code == 403
    assert (
        client.patch(
            f"/api/v1/tasks/{task_id}/status",
            json={"status": "IN_PROGRESS"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/tasks/{task_id}/comments",
            json={"message": "Unauthorized comment"},
        ).status_code
        == 403
    )


def test_invalid_task_input_rejected(client: TestClient, seed_users):
    login_as(client, "admin@example.com")
    proj = _create_sample_project(
        client, str(seed_users["pm1"].id), [str(seed_users["dev1"].id)]
    ).json()

    login_as(client, "pm1@example.com")
    # Due date earlier than start date
    bad_dates = client.post(
        "/api/v1/tasks",
        json={
            "title": "Bad date range",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "HIGH",
            "start_date": (date.today() + timedelta(days=5)).isoformat(),
            "due_date": date.today().isoformat(),
        },
    )
    assert bad_dates.status_code == 422

    # Missing title and invalid priority
    bad_payload = client.post(
        "/api/v1/tasks",
        json={
            "title": "A",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "URGENT_INVALID",
            "due_date": date.today().isoformat(),
        },
    )
    assert bad_payload.status_code == 422

