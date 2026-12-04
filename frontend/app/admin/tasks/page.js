"use client";

import { AppShell } from "@/components/AppShell";
import { TasksWorkspace } from "@/components/TasksWorkspace";
import { ROLES } from "@/utils/constants";

export default function AdminTasksPage() {
  return (
    <AppShell allowedRoles={[ROLES.ADMIN]} sectionLabel="All Tasks">
      <TasksWorkspace
        title="All Tasks"
        subtitle="Inspect, filter, reassign, and manage tasks across all projects."
      />
    </AppShell>
  );
}

