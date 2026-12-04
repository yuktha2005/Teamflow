# TeamFlow Demonstration Script

Use this step-by-step walkthrough to demonstrate TeamFlow's end-to-end capabilities across all three user roles.

## Prerequisites

1. Start the platform using `./start.sh`.
2. Ensure demo users and projects are seeded (or create them live during Step 2):
   ```bash
   cd backend
   python -m app.database.seed --demo
   ```
3. Open `http://localhost:3000` in your browser.

---

## Demo Walkthrough

### 1. Authentication & Security
- Navigate to `http://localhost:3000/login`.
- Briefly show `/register` and highlight that public registration provisions **Developer** accounts only.
- Sign in as **Administrator** (`admin@teamflow.app`).
- Point out HTTP-only cookie session handling and automatic role-based redirect to `/admin`.

### 2. Admin User & Project Management
- On the **Admin Dashboard**, review organization-wide metrics (Total Users, Projects, Tasks, Completion %, Project Pulse, and Team Workload).
- Open **User Management** (`/admin/users`): create or toggle a user account and show role filtering and pagination.
- Open **Project Management** (`/admin/projects`): create a new project, assign a Project Manager, and select multiple Developers.
- Open the project workspace (`/projects/[id]`) to show **Project Pulse** health calculation and team roster management.

### 3. Project Manager Task Assignment & Workload
- Sign out and sign in as **Project Manager** (`priya.pm@teamflow.app`).
- On `/manager`, highlight that the PM sees **only their assigned projects** (not other PMs' projects).
- Open **Team Workload** (`/manager/workload`) to show active task distribution and workload imbalance alerts.
- Open **Task Management** (`/manager/tasks`), create a new task with **CRITICAL** or **HIGH** priority, assign it to a developer belonging to the project, and set a due date.

### 4. Developer Task Updates & Collaboration
- Sign out and sign in as **Developer** (`aarav.dev@teamflow.app`).
- On `/developer`, show personal KPIs, upcoming deadlines, and personal charts.
- Open **My Tasks** (`/developer/tasks`), click **Start** on a `PENDING` task to move it to `IN_PROGRESS`.
- Open the task detail page (`/tasks/[id]`): post a progress comment and click **Submit for Review** with a submission summary.

### 5. Smart Review Inbox & Approval
- Sign back in as **Project Manager** (`priya.pm@teamflow.app`).
- Open **Smart Review Inbox** (`/manager/reviews`) to inspect the newly submitted task and the developer's comment inline.
- Demonstrate **Return with Feedback** (or **Approve Completed**), then open the task detail page to show the complete chronological **Activity Timeline** (`TASK_CREATED` → `TASK_ASSIGNED` → `STATUS_CHANGED` → `SUBMITTED_FOR_REVIEW` → `REVIEW_APPROVED` / `REVIEW_RETURNED` → `COMMENT_ADDED`).

### 6. Dashboard Analytics & API Docs
- Return to `/manager` or `/admin` to verify that charts and completion percentages updated immediately from PostgreSQL.
- Open `http://localhost:8000/docs` to show the interactive OpenAPI/Swagger documentation.

