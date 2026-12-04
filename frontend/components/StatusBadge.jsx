const TASK_STATUS_META = {
  PENDING: {
    label: "Pending",
    className: "bg-slate-100 text-slate-700 ring-slate-200",
    dot: "bg-slate-400",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "bg-sky-50 text-sky-700 ring-sky-200",
    dot: "bg-sky-500",
  },
  IN_REVIEW: {
    label: "In Review",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
    dot: "bg-amber-500",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    dot: "bg-emerald-500",
  },
};

const PROJECT_STATUS_META = {
  PLANNING: {
    label: "Planning",
    className: "bg-slate-100 text-slate-700 ring-slate-200",
  },
  ACTIVE: {
    label: "Active",
    className: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  },
  ON_HOLD: {
    label: "On Hold",
    className: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  },
};

const HEALTH_META = {
  "On Track": "bg-emerald-50 text-emerald-700 ring-emerald-200",
  "At Risk": "bg-amber-50 text-amber-800 ring-amber-200",
  Critical: "bg-rose-50 text-rose-700 ring-rose-200",
};

const WORKLOAD_META = {
  Light: "bg-sky-50 text-sky-700 ring-sky-200",
  Balanced: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  Heavy: "bg-rose-50 text-rose-700 ring-rose-200",
};

const ROLE_META = {
  ADMIN: { label: "Admin", className: "bg-violet-50 text-violet-700 ring-violet-200" },
  PROJECT_MANAGER: {
    label: "Project Manager",
    className: "bg-indigo-50 text-indigo-700 ring-indigo-200",
  },
  DEVELOPER: {
    label: "Developer",
    className: "bg-slate-100 text-slate-700 ring-slate-200",
  },
};

export function StatusBadge({ status }) {
  const meta = TASK_STATUS_META[status] || {
    label: status,
    className: "bg-slate-100 text-slate-700 ring-slate-200",
    dot: "bg-slate-400",
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function ProjectStatusBadge({ status }) {
  const meta = PROJECT_STATUS_META[status] || {
    label: status,
    className: "bg-slate-100 text-slate-700 ring-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function HealthBadge({ label }) {
  const cls = HEALTH_META[label] || "bg-slate-100 text-slate-700 ring-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}
    >
      {label}
    </span>
  );
}

export function WorkloadBadge({ level }) {
  const cls = WORKLOAD_META[level] || "bg-slate-100 text-slate-700 ring-slate-200";
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${cls}`}
    >
      {level}
    </span>
  );
}

export function RoleBadge({ role }) {
  const meta = ROLE_META[role] || {
    label: role,
    className: "bg-slate-100 text-slate-700 ring-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

