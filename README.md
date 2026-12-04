# TeamFlow — Project and Team Operations Platform

TeamFlow is a full-stack, role-based Project and Team Operations Platform built with **Next.js (App Router)**, **FastAPI**, **SQLAlchemy 2.x**, **Alembic**, and **PostgreSQL**. Administrators manage users and projects, Project Managers coordinate tasks, review submissions, and balance developer workloads, and Developers track assigned work, collaborate via comments, and submit completed work for approval.

---

## 1. Project Overview

TeamFlow replaces fragmented spreadsheets and status trackers with a unified operational workspace backed by PostgreSQL and strict backend authorization. Every dashboard KPI, chart, health score, workload indicator, and activity timeline is computed directly from live database records.

## 2. Main Objectives

- Centralize project creation, team membership, and task delivery across **Admin**, **Project Manager**, and **Developer** personas.
- Enforce strict **backend Role-Based Access Control (RBAC)** and **resource ownership / IDOR protection** on every FastAPI endpoint.
- Enforce a structured task review lifecycle (`PENDING → IN_PROGRESS → IN_REVIEW → COMPLETED`) with transactional activity logging.
- Surface proactive operational intelligence via **Project Pulse**, **Team Workload Intelligence**, **Smart Review Inbox**, and **Activity Timeline**.

## 3. Features

### Core Platform Capabilities
- **Authentication & Security**: Bcrypt password hashing, signed JWT access tokens in `HttpOnly`, `SameSite=Lax` cookies, public Developer-only registration, and Next.js route protection.
- **User Administration (Admin)**: Create, edit, search, filter, paginate, activate/deactivate, and delete user accounts across roles.
- **Project Management**: Full project CRUD, date-range validation, Project Manager assignment, multi-developer project membership, search, status/manager filters, and pagination.
- **Task Management**: Priorities (`LOW`, `MEDIUM`, `HIGH`, `CRITICAL`), statuses (`PENDING`, `IN_PROGRESS`, `IN_REVIEW`, `COMPLETED`), automatic overdue detection, search, multi-filter, due-date sorting, and pagination.
- **Collaboration & Audit**: Chronological task comments and transactional `ActivityLogs` recording creations, assignments, reassignments, priority/due-date edits, status transitions, and review decisions.
- **Role-Specific Dashboards & Analytics**: Dedicated dashboards for Admin, Project Manager, and Developer with responsive Recharts visualizations and empty states.

### Innovative Features (Live PostgreSQL-Backed)
- **Project Pulse**: Computes real-time project completion percentage, pending/completed/overdue counts, upcoming deadlines (next 3 days), critical open tasks, and a deterministic health classification:
  - **Critical**: `overdue_tasks >= 2`, OR `overdue_tasks / total_tasks > 25%`, OR project `end_date` has passed while not `COMPLETED`, OR `critical_tasks > 0` with `overdue_tasks > 0`.
  - **At Risk**: `overdue_tasks == 1`, OR `critical_tasks >= 2`, OR `end_date` is within 7 days with completion `< 70%`.
  - **On Track**: All other cases.
- **Team Workload Intelligence**: Aggregates each developer's pending, in-progress, in-review, overdue, and completed tasks, calculates the team average active load, classifies load (`Light`, `Balanced`, `Heavy`), and flags workload imbalances.
- **Smart Review Inbox**: Dedicated Project Manager queue showing tasks in `IN_REVIEW` with latest developer notes, one-click **Approve Completed**, and **Return with Feedback** (requiring a feedback comment and returning the task to `IN_PROGRESS`).
- **Activity Timeline**: Chronological audit stream displaying actor, timestamp, action type, and old → new values.

## 4. User Roles and Permissions

| Capability | Admin | Project Manager | Developer |
| :--- | :---: | :---: | :---: |
| Register / Manage Users & Assign Roles | Yes | No (`403`) | No (`403`) |
| Create / Update / Delete Projects | Yes | No (`403`) | No (`403`) |
| View Projects | All | Assigned only | Member / Task projects only |
| Manage Project Members | Any project | Assigned projects | No (`403`) |
| Create / Edit / Reassign / Delete Tasks | All projects | Assigned projects | No (`403`) |
| View Tasks | All | Tasks in assigned projects | Own assigned tasks only |
| Start / Submit Task for Review | Yes | Yes | Own tasks (`PENDING → IN_PROGRESS → IN_REVIEW`) |
| Approve (`COMPLETED`) / Return (`IN_PROGRESS`) | Yes | Assigned projects | No (`403` blocked) |
| Comment & View Activity History | All tasks | Assigned project tasks | Own assigned tasks |
| View Team Workload Intelligence | Organization-wide | Assigned project devs | No (`403`) |

## 5. Technology Stack

- **Frontend**: Next.js 16 (App Router), React 19, JavaScript (JSX), Tailwind CSS v4, Recharts, React Hook Form + Zod, Lucide React
- **Backend**: Python 3.14, FastAPI, Pydantic v2, SQLAlchemy 2.x, Alembic, PyJWT, bcrypt
- **Database**: PostgreSQL 18 (`psycopg` v3 binary driver)
- **Testing**: Pytest, FastAPI `TestClient` (`httpx`)

## 6. Architecture Explanation

- **Frontend (`frontend/`)**: Uses Next.js App Router with `proxy.js` edge route protection and `AuthContext` (`credentials: "include"`) for session verification. Reusable UI components (`Modal` via native `<dialog>`, `DataTable`, `SearchBar`, `FilterPanel`, `Pagination`, `Charts`, `TasksWorkspace`) communicate with FastAPI over `/api/v1/*`.
- **Backend (`backend/app/`)**: Layered architecture separating HTTP routing (`api/v1/`), request/response validation (`schemas/`), authentication & RBAC dependencies (`dependencies/auth.py`), business logic & transactions (`services/`), and ORM persistence (`models/`). Centralized exception handlers in `core/exceptions.py` return uniform JSON error payloads (`detail`, `error_code`, `errors`).

## 7. Database Schema and Relationships

- **`users`**: `id` (UUID PK), `full_name`, `email`, `password_hash`, `role` (`ADMIN | PROJECT_MANAGER | DEVELOPER`), `is_active`, `created_at`, `updated_at`.
- **`projects`**: `id` (UUID PK), `name`, `description`, `manager_id` (FK → `users.id`), `status` (`PLANNING | ACTIVE | ON_HOLD | COMPLETED`), `start_date`, `end_date`, `created_by` (FK → `users.id`), `created_at`, `updated_at`.
- **`project_members`**: `id` (UUID PK), `project_id` (FK → `projects.id`), `developer_id` (FK → `users.id`), `created_at`. Unique constraint on `(project_id, developer_id)`.
- **`tasks`**: `id` (UUID PK), `title`, `description`, `project_id` (FK → `projects.id`), `assigned_to` (FK → `users.id`), `created_by` (FK → `users.id`), `priority` (`LOW | MEDIUM | HIGH | CRITICAL`), `status` (`PENDING | IN_PROGRESS | IN_REVIEW | COMPLETED`), `start_date`, `due_date`, `created_at`, `updated_at`.
- **`comments`**: `id` (UUID PK), `task_id` (FK → `tasks.id`), `user_id` (FK → `users.id`), `message`, `created_at`, `updated_at`.
- **`activity_logs`**: `id` (UUID PK), `task_id` (FK → `tasks.id`, nullable), `project_id` (FK → `projects.id`), `user_id` (FK → `users.id`), `action`, `old_value`, `new_value`, `created_at`.

## 8. Database Indexing Decisions

| Table | Index Name | Columns | Purpose |
| :--- | :--- | :--- | :--- |
| `users` | `ix_users_email` (Unique) | `(email)` | Enforces unique emails and accelerates login/lookup queries. |
| `users` | `ix_users_role_active` | `(role, is_active)` | Speeds up Admin dropdowns for active Project Managers and Developers. |
| `projects` | `ix_projects_manager_id` | `(manager_id)` | Optimizes Project Manager scoping (`WHERE manager_id = ...`). |
| `projects` | `ix_projects_status`, `ix_projects_name` | `(status)`, `(name)` | Accelerates project filtering and sorting. |
| `project_members` | `ix_project_members_project_developer` | `(project_id, developer_id)` | Fast membership checks during task assignment validation. |
| `project_members` | `ix_project_members_developer_id` | `(developer_id)` | Fast reverse lookup of projects belonging to a developer. |
| `tasks` | `ix_tasks_assigned_to`, `ix_tasks_status`, `ix_tasks_due_date` | `(assigned_to)`, `(status)`, `(due_date)` | Supports Developer task views, overdue queries, and due-date sorting. |
| `tasks` | `ix_tasks_project_status`, `ix_tasks_project_priority`, `ix_tasks_assignee_status`, `ix_tasks_project_due_date` | Composite indexes | Covers combined dashboard aggregations and filtered paginated task queries without full table scans. |
| `comments` | `ix_comments_task_created_at` | `(task_id, created_at)` | Chronological comment retrieval per task without extra sorting overhead. |
| `activity_logs` | `ix_activity_logs_task_created_at`, `ix_activity_logs_project_created_at` | `(task_id, created_at)`, `(project_id, created_at)` | Fast timeline rendering for both task detail and project history views. |

To prevent N+1 queries, listing and detail endpoints use SQLAlchemy `joinedload()` for related users/projects and single `GROUP BY` aggregate queries for comment counts, dashboard KPIs, and developer workload statistics.

## 9. Project Folder Structure

```text
teamflow/
├── backend/
│   ├── alembic/
│   │   ├── versions/0001_initial_schema.py
│   │   └── env.py
│   ├── alembic.ini
│   ├── requirements.txt
│   └── app/
│       ├── main.py
│       ├── core/           # config, security (bcrypt/JWT), exceptions
│       ├── database/       # connection, base, init_db, seed
│       ├── models/         # SQLAlchemy 2.x models & indexes
│       ├── schemas/        # Pydantic v2 validation schemas
│       ├── dependencies/   # cookie/bearer JWT & role guards
│       ├── services/       # business rules, Pulse, workload, transactions
│       ├── api/v1/         # versioned REST routers
│       └── tests/          # automated Pytest suite
├── frontend/
│   ├── app/                # Next.js App Router pages (admin, manager, developer, shared)
│   ├── components/         # Reusable UI components & Recharts visualizations
│   ├── context/            # AuthContext, ToastContext
│   ├── hooks/              # useDebounce
│   ├── services/           # API client modules
│   ├── utils/              # constants & formatters
│   ├── proxy.js            # Next.js route protection
│   ├── package.json
│   └── package-lock.json
├── docs/
│   └── demo-script.md
├── screenshots/
├── .env.example
├── start.sh
├── stop.sh
└── README.md
```

## 10. Prerequisites

- **Python** 3.12+ (verified on Python 3.14.7)
- **Node.js** 20+ and **npm** (verified on Node v24.20.0 / npm 11.19.0)
- **PostgreSQL** 15+ (verified on PostgreSQL 18.6)
- **Bash shell** (Linux, macOS, WSL, or Git Bash on Windows)

## 11. Installation Instructions

```bash
# 1. Backend virtual environment & pinned dependencies
cd backend
python -m venv .venv
source .venv/bin/activate      # Windows Git Bash: source .venv/Scripts/activate
pip install -r requirements.txt

# 2. Frontend dependencies (clean install from committed lockfile)
cd ../frontend
npm ci
```

## 12. Environment Configuration

Copy `.env.example` to `.env` in the repository root and update your PostgreSQL credentials and `SECRET_KEY`:

```bash
cp .env.example .env
```

Required variables in `.env`:
- `DATABASE_URL` — Primary PostgreSQL connection URL (`postgresql+psycopg://user:password@localhost:5432/teamflow`)
- `TEST_DATABASE_URL` — Isolated test PostgreSQL URL (`postgresql+psycopg://user:password@localhost:5432/teamflow_test`)
- `SECRET_KEY` — Strong random JWT signing key (16+ characters)
- `ACCESS_TOKEN_EXPIRE_MINUTES` — Token lifetime in minutes (default `60`)
- `FRONTEND_ORIGIN` — Allowed CORS origin (`http://localhost:3000`)
- `NEXT_PUBLIC_API_URL` — Backend API base URL (`http://localhost:8000/api/v1`)
- `BACKEND_PORT` / `FRONTEND_PORT` — Service ports (`8000` / `3000`)
- `SEED_ADMIN_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` — Initial admin bootstrap credentials

## 13. Database Creation and Migration Instructions

```bash
cd backend
# Create the target PostgreSQL database if it does not exist yet
python -m app.database.init_db

# Apply Alembic migrations
python -m alembic upgrade head
```

## 14. Admin Account Setup

Run the idempotent seed utility (also executed automatically by `./start.sh`):

```bash
cd backend
# Create only the configured Admin account (from SEED_ADMIN_* in .env)
python -m app.database.seed

# Optional: also populate sample Project Managers, Developers, Projects, and Tasks for evaluation
python -m app.database.seed --demo
```

Demo credentials (when `--demo` is run):
- **Admin**: `admin@teamflow.app` (password from `SEED_ADMIN_PASSWORD` in `.env`, default `ChangeMe123!`)
- **Project Manager**: `priya.pm@teamflow.app` / `TeamFlow123!`
- **Developer**: `aarav.dev@teamflow.app` / `TeamFlow123!`

## 15. Application Startup Instructions

```bash
chmod +x start.sh stop.sh
./start.sh
```

`start.sh` validates software/environment configuration, verifies PostgreSQL connectivity, runs `alembic upgrade head` and admin seeding, builds the Next.js production bundle if needed, starts both services in the background with separate PID files (`.pids/`) and logs (`logs/`), and verifies both health endpoints before printing the URLs.

## 16. Application Shutdown Instructions

```bash
./stop.sh
```

`stop.sh` reads only the PIDs saved by `./start.sh`, gracefully terminates the FastAPI and Next.js processes and their child trees, waits for shutdown, uses forced termination only on timeout, and removes `.pids/*.pid`. It is safe to run even when the app is already stopped.

## 17. Frontend and Backend URLs

- **Frontend Application**: `http://localhost:3000`
- **Backend REST API (`/api/v1`)**: `http://localhost:8000/api/v1`
- **Backend Health Check**: `http://localhost:8000/health`

## 18. API Documentation URL

- **Swagger UI**: `http://localhost:8000/docs`
- **ReDoc**: `http://localhost:8000/redoc`

## 19. Testing Instructions

Tests execute against an isolated PostgreSQL test database (`TEST_DATABASE_URL`, e.g., `teamflow_test`) and never touch the primary database:

```bash
cd backend
python -m pytest -v
```

Frontend lint & production build checks:

```bash
cd frontend
npm run lint
npm run build
```

## 20. Test Results

Observed execution of `pytest -v` against PostgreSQL 18 (`teamflow_test`):

```text
app/tests/test_auth_and_roles.py::test_successful_user_login_and_me PASSED             [  7%]
app/tests/test_auth_and_roles.py::test_invalid_login_credentials PASSED              [ 14%]
app/tests/test_auth_and_roles.py::test_unauthorized_access_without_jwt PASSED          [ 21%]
app/tests/test_auth_and_roles.py::test_public_registration_always_creates_developer PASSED [ 28%]
app/tests/test_auth_and_roles.py::test_role_based_authorization_enforced PASSED        [ 35%]
app/tests/test_projects_and_tasks.py::test_admin_project_creation_and_member_assignment PASSED [ 42%]
app/tests/test_projects_and_tasks.py::test_project_manager_access_restrictions PASSED  [ 50%]
app/tests/test_projects_and_tasks.py::test_task_creation_assignment_and_membership_validation PASSED [ 57%]
app/tests/test_projects_and_tasks.py::test_developer_task_ownership_idor_protection PASSED [ 64%]
app/tests/test_projects_and_tasks.py::test_invalid_task_input_rejected PASSED         [ 71%]
app/tests/test_security_and_analytics.py::test_comment_creation_permissions_enforced PASSED [ 78%]
app/tests/test_security_and_analytics.py::test_project_pulse_health_labels PASSED      [ 85%]
app/tests/test_security_and_analytics.py::test_pagination_filtering_and_deactivated_user_blocked PASSED [ 92%]
app/tests/test_workflow_comments_dashboard.py::test_task_workflow_review_comments_activity_and_dashboard PASSED [100%]

14 passed in 29.41s
```

## 21. Screenshots

| View | Screenshot |
| :--- | :--- |
| Login | ![Login](screenshots/01-login.png) |
| Admin Dashboard | ![Admin Dashboard](screenshots/02-admin-dashboard.png) |
| Admin User Management | ![User Management](screenshots/03-admin-users.png) |
| Admin Project Management | ![Project Management](screenshots/04-admin-projects.png) |
| Project Detail & Project Pulse | ![Project Detail](screenshots/05-project-detail.png) |
| Project Manager Dashboard | ![Manager Dashboard](screenshots/06-manager-dashboard.png) |
| Smart Review Inbox | ![Review Inbox](screenshots/07-review-inbox.png) |
| Team Workload Intelligence | ![Team Workload](screenshots/08-team-workload.png) |
| Developer Dashboard | ![Developer Dashboard](screenshots/09-developer-dashboard.png) |
| Task Detail, Comments & Timeline | ![Task Detail](screenshots/10-task-detail.png) |

See [docs/demo-script.md](docs/demo-script.md) for the live demonstration walkthrough.

## 22. Future Enhancements

- Real-time WebSocket/SSE notifications for task assignments and review submissions.
- Email digest alerts for overdue and upcoming deadlines.
- File attachments on tasks and review submissions backed by object storage.
- Sprint velocity burndown charts and CSV/PDF reporting exports.

