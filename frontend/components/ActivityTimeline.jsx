import { ACTION_LABELS, formatDateTime } from "@/utils/constants";
import { EmptyState } from "./EmptyState";
import { History } from "lucide-react";

export function ActivityTimeline({ items = [] }) {
  if (!items || items.length === 0) {
    return (
      <EmptyState
        icon={History}
        title="No activity recorded yet"
        description="Status updates, assignments, and comments appear chronologically here."
      />
    );
  }

  return (
    <ol className="relative space-y-4 border-l-2 border-slate-200 ml-3 pl-5">
      {items.map((item) => {
        const label = ACTION_LABELS[item.action] || item.action;
        return (
          <li key={item.id} className="relative">
            <span
              aria-hidden="true"
              className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-indigo-600 ring-2 ring-indigo-100"
            />
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-3.5 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-slate-900">{label}</p>
                <time className="text-xs text-slate-500">
                  {formatDateTime(item.created_at)}
                </time>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                By{" "}
                <span className="font-semibold text-slate-800">
                  {item.actor?.full_name || "System"}
                </span>
              </p>
              {(item.old_value || item.new_value) ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                  {item.old_value ? (
                    <span className="rounded-md bg-slate-200/70 px-2 py-0.5 text-slate-700">
                      {item.old_value}
                    </span>
                  ) : null}
                  {item.old_value && item.new_value ? (
                    <span aria-hidden="true" className="text-slate-400">
                      →
                    </span>
                  ) : null}
                  {item.new_value ? (
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                      {item.new_value}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

