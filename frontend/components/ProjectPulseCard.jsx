import Link from "next/link";
import { Activity, AlertTriangle, CalendarClock, CheckCircle2, Flame } from "lucide-react";
import { HealthBadge, ProjectStatusBadge } from "./StatusBadge";

export function ProjectPulseCard({ project }) {
  const pulse = project.pulse || {
    total_tasks: 0,
    pending_tasks: 0,
    completed_tasks: 0,
    overdue_tasks: 0,
    upcoming_deadlines: 0,
    critical_tasks: 0,
    completion_percentage: 0,
    health_label: "On Track",
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between gap-4">
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link
              href={`/projects/${project.id}`}
              className="text-base font-bold text-slate-900 hover:text-indigo-600 transition-colors line-clamp-1"
            >
              {project.name}
            </Link>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <ProjectStatusBadge status={project.status} />
              <HealthBadge label={pulse.health_label} />
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700">
            <Activity className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            {pulse.completion_percentage}%
          </div>
        </div>

        <div className="mt-4">
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all ${
                pulse.health_label === "Critical"
                  ? "bg-rose-500"
                  : pulse.health_label === "At Risk"
                  ? "bg-amber-500"
                  : "bg-emerald-500"
              }`}
              style={{ width: `${Math.min(100, pulse.completion_percentage)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100 text-xs">
        <div className="flex items-center gap-1.5 text-slate-600">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span>{pulse.completed_tasks}/{pulse.total_tasks} done</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-600">
          <AlertTriangle
            className={`h-3.5 w-3.5 ${pulse.overdue_tasks > 0 ? "text-rose-600" : "text-slate-400"}`}
            aria-hidden="true"
          />
          <span>{pulse.overdue_tasks} overdue</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-600">
          <CalendarClock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
          <span>{pulse.upcoming_deadlines} due soon</span>
        </div>
        <div className="flex items-center gap-1.5 text-slate-600">
          <Flame
            className={`h-3.5 w-3.5 ${pulse.critical_tasks > 0 ? "text-rose-600" : "text-slate-400"}`}
            aria-hidden="true"
          />
          <span>{pulse.critical_tasks} critical</span>
        </div>
      </div>
    </div>
  );
}

