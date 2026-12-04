"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  TrendingUp,
  Users,
  Activity,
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
import { HealthBadge, ProjectStatusBadge, WorkloadBadge } from "@/components/StatusBadge";
import { dashboardService } from "@/services/dashboardService";
import { ROLES } from "@/utils/constants";

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [charts, setCharts] = useState(null);
  const [workload, setWorkload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sumRes, chartRes, workRes] = await Promise.all([
        dashboardService.summary(),
        dashboardService.charts(),
        dashboardService.workload(),
      ]);
      setSummary(sumRes);
      setCharts(chartRes);
      setWorkload(workRes);
    } catch (err) {
      setError(err.message || "Failed to load admin analytics.");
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
    <AppShell allowedRoles={[ROLES.ADMIN]} sectionLabel="Administrator Overview">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Admin Operations Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Organization-wide users, project health, task delivery, and workload metrics.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/admin/users"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Manage Users
            </Link>
            <Link
              href="/admin/projects"
              className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Manage Projects
            </Link>
          </div>
        </div>

        <ErrorMessage message={error} onRetry={loadData} />

        {loading ? (
          <Loading label="Calculating real-time PostgreSQL metrics..." />
        ) : summary ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <DashboardCard
                title="Total Users"
                value={summary.total_users ?? 0}
                subtitle={`${summary.active_users ?? 0} active accounts`}
                icon={Users}
                tone="indigo"
              />
              <DashboardCard
                title="Total Projects"
                value={summary.total_projects ?? 0}
                subtitle="Across all lifecycle stages"
                icon={FolderKanban}
                tone="sky"
              />
              <DashboardCard
                title="Total Tasks"
                value={summary.total_tasks}
                subtitle={`${summary.pending_tasks} pending · ${summary.in_progress_tasks} active`}
                icon={ListTodo}
                tone="slate"
              />
              <DashboardCard
                title="Completion Rate"
                value={`${summary.completion_percentage}%`}
                subtitle={`${summary.completed_tasks} completed · ${summary.overdue_tasks} overdue`}
                icon={TrendingUp}
                tone="emerald"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <DashboardCard
                title="Pending Tasks"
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
                title="Completed Tasks"
                value={summary.completed_tasks}
                icon={CheckCircle2}
                tone="emerald"
              />
              <DashboardCard
                title="Overdue Tasks"
                value={summary.overdue_tasks}
                icon={AlertTriangle}
                tone={summary.overdue_tasks > 0 ? "rose" : "slate"}
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <StatusDonutChart data={charts?.tasks_by_status || []} />
              <PriorityBarChart data={charts?.tasks_by_priority || []} />
              <ProjectProgressChart data={charts?.project_progress || []} />
              <WorkloadBarChart data={charts?.developer_workload || []} />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Project Pulse Overview
                    </h2>
                    <p className="text-xs text-slate-500">
                      Health status derived from overdue ratio and critical tasks
                    </p>
                  </div>
                  <Link
                    href="/admin/projects"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    View all
                  </Link>
                </div>
                {summary.project_pulses?.length ? (
                  <div className="space-y-3">
                    {summary.project_pulses.map((p) => (
                      <div
                        key={p.project_id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <Link
                            href={`/projects/${p.project_id}`}
                            className="text-sm font-semibold text-slate-900 hover:text-indigo-600 truncate block"
                          >
                            {p.project_name}
                          </Link>
                          <div className="mt-1 flex items-center gap-2">
                            <ProjectStatusBadge status={p.status} />
                            <HealthBadge label={p.health_label} />
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold text-slate-900">
                            {p.completion_percentage}%
                          </p>
                          <p className="text-xs text-slate-500">
                            {p.completed_tasks}/{p.total_tasks} tasks
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No projects created yet"
                    description="Create a project to monitor Project Pulse health metrics."
                  />
                )}
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Team Workload Overview
                    </h2>
                    <p className="text-xs text-slate-500">
                      Average active tasks per developer:{" "}
                      {workload?.average_active_tasks ?? 0}
                    </p>
                  </div>
                  <Link
                    href="/manager/workload"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Full report
                  </Link>
                </div>
                {workload?.items?.length ? (
                  <div className="space-y-2.5">
                    {workload.items.map((dev) => (
                      <div
                        key={dev.developer_id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {dev.full_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {dev.in_progress_tasks} in progress · {dev.in_review_tasks} in review ·{" "}
                            {dev.overdue_tasks} overdue
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-semibold text-slate-700">
                            {dev.total_tasks} total
                          </span>
                          <WorkloadBadge level={dev.workload_level} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No developers registered"
                    description="Add developer accounts to inspect team workload distribution."
                  />
                )}
              </section>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
