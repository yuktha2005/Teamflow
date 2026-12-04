from datetime import date, timedelta

from fastapi.testclient import TestClient

from app.tests.conftest import login_as


def test_task_workflow_review_comments_activity_and_dashboard(client: TestClient, seed_users):
    # 1. Admin creates project with PM1 and Dev1
    login_as(client, "admin@example.com")
    proj = client.post(
        "/api/v1/projects",
        json={
            "name": "Analytics Engine",
            "description": "Real-time metrics pipeline",
            "manager_id": str(seed_users["pm1"].id),
            "status": "ACTIVE",
            "start_date": (date.today() - timedelta(days=5)).isoformat(),
            "end_date": (date.today() + timedelta(days=20)).isoformat(),
            "developer_ids": [str(seed_users["dev1"].id)],
        },
    ).json()

    # 2. PM1 creates an overdue task and an active task
    login_as(client, "pm1@example.com")
    task1 = client.post(
        "/api/v1/tasks",
        json={
            "title": "Build SQL aggregation endpoint",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "HIGH",
            "due_date": (date.today() + timedelta(days=2)).isoformat(),
        },
    ).json()
    task2 = client.post(
        "/api/v1/tasks",
        json={
            "title": "Overdue SLA check",
            "project_id": proj["id"],
            "assigned_to": str(seed_users["dev1"].id),
            "priority": "CRITICAL",
            "due_date": (date.today() - timedelta(days=1)).isoformat(),
        },
    ).json()
    assert task2["is_overdue"] is True

    # 3. Dev1 starts task1, comments, and submits for review (cannot mark COMPLETED directly)
    login_as(client, "dev1@example.com")
    start_res = client.patch(
        f"/api/v1/tasks/{task1['id']}/status",
        json={"status": "IN_PROGRESS"},
    )
    assert start_res.status_code == 200
    assert start_res.json()["status"] == "IN_PROGRESS"

    direct_complete = client.patch(
        f"/api/v1/tasks/{task1['id']}/status",
        json={"status": "COMPLETED"},
    )
    assert direct_complete.status_code == 403

    comment_res = client.post(
        f"/api/v1/tasks/{task1['id']}/comments",
        json={"message": "Implemented query and unit tests."},
    )
    assert comment_res.status_code == 201
    assert comment_res.json()["author"]["email"] == "dev1@example.com"

    submit_res = client.patch(
        f"/api/v1/tasks/{task1['id']}/status",
        json={"status": "IN_REVIEW", "comment": "Ready for PM review."},
    )
    assert submit_res.status_code == 200
    assert submit_res.json()["status"] == "IN_REVIEW"

    # 4. PM1 sees task1 in Review Inbox, returns it with feedback, Dev1 resubmits, PM1 approves
    login_as(client, "pm1@example.com")
    reviews_res = client.get("/api/v1/reviews")
    assert reviews_res.status_code == 200
    assert any(t["id"] == task1["id"] for t in reviews_res.json()["items"])

    return_res = client.post(
        f"/api/v1/tasks/{task1['id']}/review",
        json={"decision": "RETURN", "feedback": "Please add pagination edge-case test."},
    )
    assert return_res.status_code == 200
    assert return_res.json()["status"] == "IN_PROGRESS"

    login_as(client, "dev1@example.com")
    resubmit_res = client.patch(
        f"/api/v1/tasks/{task1['id']}/status",
        json={"status": "IN_REVIEW"},
    )
    assert resubmit_res.status_code == 200

    login_as(client, "pm1@example.com")
    approve_res = client.post(
        f"/api/v1/tasks/{task1['id']}/review",
        json={"decision": "APPROVE", "feedback": "Looks great, approved!"},
    )
    assert approve_res.status_code == 200
    assert approve_res.json()["status"] == "COMPLETED"

    # 5. Verify comments & activity timeline captured all events
    comments = client.get(f"/api/v1/tasks/{task1['id']}/comments").json()
    assert len(comments) == 4

    activities = client.get(f"/api/v1/tasks/{task1['id']}/activity").json()
    actions = [a["action"] for a in activities]
    for expected_action in [
        "TASK_CREATED",
        "TASK_ASSIGNED",
        "STATUS_CHANGED",
        "SUBMITTED_FOR_REVIEW",
        "REVIEW_RETURNED",
        "REVIEW_APPROVED",
        "COMMENT_ADDED",
    ]:
        assert expected_action in actions

    # 6. Verify Dashboard summary, charts, and workload reflect real DB state
    summary = client.get("/api/v1/dashboard/summary").json()
    assert summary["assigned_projects"] == 1
    assert summary["total_tasks"] == 2
    assert summary["completed_tasks"] == 1
    assert summary["overdue_tasks"] == 1
    assert summary["completion_percentage"] == 50.0

    charts = client.get("/api/v1/dashboard/charts").json()
    assert sum(item["count"] for item in charts["tasks_by_status"]) == 2

    workload = client.get("/api/v1/dashboard/workload").json()
    assert len(workload["items"]) == 1
    assert workload["items"][0]["completed_tasks"] == 1
    assert workload["items"][0]["overdue_tasks"] == 1

