"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Inbox,
  ListTodo,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DashboardCard } from "@/components/DashboardCard";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Loading } from "@/components/Loading";
import { EmptyState } from "@/components/EmptyState";
import { PriorityBarChart, StatusDonutChart } from "@/components/Charts";
import { PriorityBadge } from "@/components/PriorityBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { dashboardService } from "@/services/dashboardService";
import { ROLES, formatDate } from "@/utils/constants";

export default function DeveloperDashboardPage() {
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
      setError(err.message || "Failed to load developer dashboard.");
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
    <AppShell allowedRoles={[ROLES.DEVELOPER]} sectionLabel="Developer Workspace">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              My Developer Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track your assigned tasks, upcoming deadlines, review submissions, and progress.
            </p>
          </div>
          <Link
            href="/developer/tasks"
            className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            Open My Tasks
          </Link>
        </div>

        <ErrorMessage message={error} onRetry={loadData} />

        {loading ? (
          <Loading label="Loading your personal task analytics..." />
        ) : summary ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <DashboardCard
                title="My Total Tasks"
                value={summary.total_tasks}
                icon={ListTodo}
                tone="indigo"
              />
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
                title="Awaiting Review"
                value={summary.in_review_tasks}
                icon={Inbox}
                tone="amber"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
              <DashboardCard
                title="Upcoming (7 Days)"
                value={summary.upcoming_deadlines_count}
                icon={CalendarClock}
                tone="amber"
              />
              <DashboardCard
                title="Personal Completion"
                value={`${summary.completion_percentage}%`}
                icon={TrendingUp}
                tone="emerald"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <StatusDonutChart data={charts?.tasks_by_status || []} />
              <PriorityBarChart data={charts?.tasks_by_priority || []} />
            </div>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Upcoming Deadlines (Next 7 Days)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Prioritize tasks approaching their due date
                  </p>
                </div>
                <Link
                  href="/developer/tasks"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                >
                  View all tasks
                </Link>
              </div>
              {summary.upcoming_deadlines?.length ? (
                <div className="space-y-3">
                  {summary.upcoming_deadlines.map((t) => (
                    <div
                      key={t.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/tasks/${t.id}`}
                          className="text-sm font-semibold text-slate-900 hover:text-indigo-600 truncate block"
                        >
                          {t.title}
                        </Link>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {t.project?.name}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <PriorityBadge priority={t.priority} />
                        <StatusBadge status={t.status} />
                        <span className="text-xs font-semibold text-slate-700">
                          Due {formatDate(t.due_date)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={CalendarClock}
                  title="No upcoming deadlines this week"
                  description="You have no uncompleted tasks due in the next 7 days."
                />
              )}
            </section>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
