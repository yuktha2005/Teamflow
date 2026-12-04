"use client";

import { AppShell } from "@/components/AppShell";
import { TasksWorkspace } from "@/components/TasksWorkspace";
import { ROLES } from "@/utils/constants";

export default function DeveloperTasksPage() {
  return (
    <AppShell allowedRoles={[ROLES.DEVELOPER]} sectionLabel="My Tasks">
      <TasksWorkspace
        title="My Assigned Tasks"
        subtitle="Start pending work, collaborate via comments, and submit completed work for review."
      />
    </AppShell>
  );
}

