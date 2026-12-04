"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderKanban,
  Inbox,
  ListTodo,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DashboardCard } from "@/components/DashboardCard";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Loading } from "@/components/Loading";
import { EmptyState } from "@/components/EmptyState";
import {
  PriorityBarChart,
  ProjectProgressChart,
  StatusDonutChart,
  WorkloadBarChart,
} from "@/components/Charts";
import { HealthBadge, ProjectStatusBadge } from "@/components/StatusBadge";
import { dashboardService } from "@/services/dashboardService";
import { ROLES } from "@/utils/constants";

export default function ManagerDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [charts, setCharts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, chartRes] = await Promise.all([
        dashboardService.summary(),
        dashboardService.charts(),
      ]);
      setSummary(sumRes);
      setCharts(chartRes);
    } catch (err) {
      setError(err.message || "Failed to load manager dashboard.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadData();
    });
    return () => {
      active = false;
    };
  }, [loadData]);

  return (
    <AppShell allowedRoles={[ROLES.PROJECT_MANAGER]} sectionLabel="Project Manager Workspace">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Project Manager Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track your assigned projects, review submitted work, and balance developer workload.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/manager/reviews"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <Inbox className="h-4 w-4" aria-hidden="true" />
              Review Inbox ({summary?.in_review_tasks ?? 0})
            </Link>
            <Link
              href="/manager/tasks"
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Manage Tasks
            </Link>
          </div>
        </div>

        <ErrorMessage message={error} onRetry={loadData} />

        {loading ? (
          <Loading label="Loading project manager metrics..." />
        ) : summary ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <DashboardCard
                title="Assigned Projects"
                value={summary.assigned_projects ?? 0}
                icon={FolderKanban}
                tone="indigo"
              />
              <DashboardCard
                title="Total Tasks"
                value={summary.total_tasks}
                subtitle={`${summary.completion_percentage}% overall completion`}
                icon={ListTodo}
                tone="sky"
              />
              <DashboardCard
                title="Awaiting Review"
                value={summary.in_review_tasks}
                subtitle="Ready for approval or feedback"
                icon={Inbox}
                tone="amber"
              />
              <DashboardCard
                title="Overdue Tasks"
                value={summary.overdue_tasks}
                subtitle={`${summary.completed_tasks} completed`}
                icon={AlertTriangle}
                tone={summary.overdue_tasks > 0 ? "rose" : "emerald"}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <DashboardCard
                title="Pending"
                value={summary.pending_tasks}
                icon={Clock}
                tone="slate"
              />
              <DashboardCard
                title="In Progress"
                value={summary.in_progress_tasks}
                icon={Activity}
                tone="sky"
              />
              <DashboardCard
                title="Completed"
                value={summary.completed_tasks}
                icon={CheckCircle2}
                tone="emerald"
              />
              <DashboardCard
                title="Completion Rate"
                value={`${summary.completion_percentage}%`}
                icon={TrendingUp}
                tone="indigo"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <StatusDonutChart data={charts?.tasks_by_status || []} />
              <PriorityBarChart data={charts?.tasks_by_priority || []} />
              <ProjectProgressChart data={charts?.project_progress || []} />
              <WorkloadBarChart data={charts?.developer_workload || []} />
            </div>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Assigned Project Health (Project Pulse)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Live completion percentages and risk indicators for your projects
                  </p>
                </div>
                <Link
                  href="/manager/projects"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  View all projects
                </Link>
              </div>
              {summary.project_pulses?.length ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {summary.project_pulses.map((p) => (
                    <div
                      key={p.project_id}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 flex items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/projects/${p.project_id}`}
                          className="text-sm font-bold text-slate-900 hover:text-indigo-600 truncate block"
                        >
                          {p.project_name}
                        </Link>
                        <div className="mt-1.5 flex items-center gap-2">
                          <ProjectStatusBadge status={p.status} />
                          <HealthBadge label={p.health_label} />
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-lg font-extrabold text-slate-900">
                          {p.completion_percentage}%
                        </p>
                        <p className="text-xs text-slate-500">
                          {p.completed_tasks}/{p.total_tasks} · {p.overdue_tasks} overdue
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No assigned projects yet"
                  description="An Administrator will assign you to projects to manage."
                />
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
