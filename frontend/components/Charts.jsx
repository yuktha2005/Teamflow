"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "./EmptyState";
import { BarChart3 } from "lucide-react";

const STATUS_COLORS = {
  PENDING: "#94a3b8",
  IN_PROGRESS: "#0ea5e9",
  IN_REVIEW: "#f59e0b",
  COMPLETED: "#10b981",
};

const PRIORITY_COLORS = {
  LOW: "#94a3b8",
  MEDIUM: "#3b82f6",
  HIGH: "#f97316",
  CRITICAL: "#ef4444",
};

export function StatusDonutChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + (item.count || 0), 0);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-900">Task Status Distribution</h2>
        <p className="text-xs text-slate-500">Live breakdown across workflow stages</p>
      </div>
      {total === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No task status data yet"
          description="Status distribution will appear once tasks are assigned."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="count"
                nameKey="label"
                cx="50%"
                cy="48%"
                innerRadius={60}
                outerRadius={92}
                paddingAngle={3}
                isAnimationActive={false}
              >
                {data.map((entry) => (
                  <Cell
                    key={entry.status}
                    fill={STATUS_COLORS[entry.status] || "#6366f1"}
                  />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  borderColor: "#e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend verticalAlign="bottom" height={36} iconType="circle" />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function PriorityBarChart({ data = [] }) {
  const total = data.reduce((sum, item) => sum + (item.count || 0), 0);

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-900">Tasks by Priority</h2>
        <p className="text-xs text-slate-500">Urgency distribution across active &amp; completed work</p>
      </div>
      {total === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No priority data yet"
          description="Priority breakdown will appear once tasks are created."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#475569" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  borderColor: "#e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="count" name="Tasks" radius={[8, 8, 0, 0]} maxBarSize={54} isAnimationActive={false}>
                {data.map((entry) => (
                  <Cell
                    key={entry.priority}
                    fill={PRIORITY_COLORS[entry.priority] || "#4f46e5"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function ProjectProgressChart({ data = [] }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-900">Project Completion Progress</h2>
        <p className="text-xs text-slate-500">Completion percentage per project</p>
      </div>
      {!data || data.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No projects available"
          description="Project completion metrics appear once projects are created."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 5, right: 24, left: 10, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 12, fill: "#475569" }} />
              <YAxis
                type="category"
                dataKey="project_name"
                width={130}
                tick={{ fontSize: 12, fill: "#334155" }}
              />
              <Tooltip
                formatter={(val) => [`${val}%`, "Completion"]}
                contentStyle={{
                  borderRadius: "12px",
                  borderColor: "#e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Bar
                dataKey="completion_percentage"
                name="Completion %"
                fill="#4f46e5"
                radius={[0, 8, 8, 0]}
                maxBarSize={28}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function WorkloadBarChart({ data = [] }) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-bold text-slate-900">Developer Workload Balance</h2>
        <p className="text-xs text-slate-500">Task allocation per developer by workflow stage</p>
      </div>
      {!data || data.length === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No developer workload data"
          description="Assign developers to projects and tasks to view workload balance."
        />
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="full_name" tick={{ fontSize: 11, fill: "#475569" }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#475569" }} />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  borderColor: "#e2e8f0",
                  fontSize: "12px",
                }}
              />
              <Legend verticalAlign="bottom" height={36} />
              <Bar dataKey="pending_tasks" stackId="a" name="Pending" fill="#94a3b8" isAnimationActive={false} />
              <Bar dataKey="in_progress_tasks" stackId="a" name="In Progress" fill="#0ea5e9" isAnimationActive={false} />
              <Bar dataKey="in_review_tasks" stackId="a" name="In Review" fill="#f59e0b" isAnimationActive={false} />
              <Bar dataKey="completed_tasks" stackId="a" name="Completed" fill="#10b981" radius={[6, 6, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

