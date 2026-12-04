import { AlertOctagon, ArrowDown, ArrowUp, Minus } from "lucide-react";

const PRIORITY_META = {
  LOW: {
    label: "Low",
    className: "bg-slate-100 text-slate-700 ring-slate-200",
    Icon: ArrowDown,
  },
  MEDIUM: {
    label: "Medium",
    className: "bg-blue-50 text-blue-700 ring-blue-200",
    Icon: Minus,
  },
  HIGH: {
    label: "High",
    className: "bg-orange-50 text-orange-700 ring-orange-200",
    Icon: ArrowUp,
  },
  CRITICAL: {
    label: "Critical",
    className: "bg-rose-50 text-rose-700 ring-rose-200",
    Icon: AlertOctagon,
  },
};

export function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.MEDIUM;
  const Icon = meta.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${meta.className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

