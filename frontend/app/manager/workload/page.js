"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, BarChart3, Users } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { DashboardCard } from "@/components/DashboardCard";
import { DataTable } from "@/components/DataTable";
import { WorkloadBarChart } from "@/components/Charts";
import { WorkloadBadge } from "@/components/StatusBadge";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Loading } from "@/components/Loading";
import { dashboardService } from "@/services/dashboardService";
import { ROLES } from "@/utils/constants";

export default function TeamWorkloadPage() {
  const [workload, setWorkload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadWorkload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await dashboardService.workload();
      setWorkload(data);
    } catch (err) {
      setError(err.message || "Failed to load team workload intelligence.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadWorkload();
    });
    return () => {
      active = false;
    };
  }, [loadWorkload]);

  const columns = [
    {
      key: "full_name",
      header: "Developer",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.full_name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { key: "total_tasks", header: "Total" },
    { key: "pending_tasks", header: "Pending" },
    { key: "in_progress_tasks", header: "In Progress" },
    { key: "in_review_tasks", header: "Awaiting Review" },
    {
      key: "overdue_tasks",
      header: "Overdue",
      render: (row) => (
        <span
          className={`font-semibold ${
            row.overdue_tasks > 0 ? "text-rose-600" : "text-slate-600"
          }`}
        >
          {row.overdue_tasks}
        </span>
      ),
    },
    { key: "completed_tasks", header: "Completed" },
    {
      key: "completion_percentage",
      header: "Completion",
      render: (row) => (
        <span className="font-semibold text-slate-800">
          {row.completion_percentage}%
        </span>
      ),
    },
    {
      key: "workload_level",
      header: "Load Status",
      render: (row) => <WorkloadBadge level={row.workload_level} />,
    },
  ];

  return (
    <AppShell
      allowedRoles={[ROLES.ADMIN, ROLES.PROJECT_MANAGER]}
      sectionLabel="Team Workload Intelligence"
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Team Workload Intelligence
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Identify overloaded developers, overdue bottlenecks, and task distribution imbalances.
          </p>
        </div>

        <ErrorMessage message={error} onRetry={loadWorkload} />

        {loading ? (
          <Loading label="Analyzing developer task allocations..." />
        ) : workload ? (
          <>
            {workload.imbalance_detected ? (
              <div
                role="status"
                className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900"
              >
                <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-bold">Workload Imbalance Detected</p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    {workload.overloaded_developers?.length
                      ? `High load or overdue bottleneck for: ${workload.overloaded_developers.join(", ")}. Consider rebalancing upcoming tasks.`
                      : "Active task counts vary significantly across your team members."}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <DashboardCard
                title="Tracked Developers"
                value={workload.items.length}
                icon={Users}
                tone="indigo"
              />
              <DashboardCard
                title="Avg Active Tasks"
                value={workload.average_active_tasks}
                subtitle="Pending + In Progress + Review"
                icon={BarChart3}
                tone="sky"
              />
              <DashboardCard
                title="Heavy Load Developers"
                value={workload.overloaded_developers.length}
                icon={AlertTriangle}
                tone={workload.overloaded_developers.length > 0 ? "rose" : "emerald"}
              />
            </div>

            <WorkloadBarChart data={workload.items} />

            <DataTable
              caption="Developer workload intelligence breakdown"
              columns={columns}
              rows={workload.items}
              keyField="developer_id"
              emptyTitle="No developers found"
              emptyDescription="Assign developers to projects to track workload balance."
            />
          </>
        ) : null}
      </div>
    </AppShell>
  );
}
