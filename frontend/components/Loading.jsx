import { Loader2 } from "lucide-react";

export function Loading({ label = "Loading...", fullPage = false }) {
  if (fullPage) {
    return (
      <div
        role="status"
        className="min-h-[60vh] flex flex-col items-center justify-center gap-3 text-slate-600"
      >
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" aria-hidden="true" />
        <p className="text-sm font-medium">{label}</p>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2.5 py-10 text-slate-500"
    >
      <Loader2 className="h-5 w-5 animate-spin text-indigo-600" aria-hidden="true" />
      <span className="text-sm font-medium">{label}</span>
    </div>
  );
}

