"use client";

import { AppShell } from "@/components/AppShell";
import { TasksWorkspace } from "@/components/TasksWorkspace";
import { ROLES } from "@/utils/constants";

export default function ManagerTasksPage() {
  return (
    <AppShell allowedRoles={[ROLES.PROJECT_MANAGER]} sectionLabel="Task Coordination">
      <TasksWorkspace
        title="Task Management"
        subtitle="Create, assign, prioritize, and monitor tasks across your assigned projects."
      />
    </AppShell>
  );
}

