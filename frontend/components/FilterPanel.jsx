export function FilterPanel({ children, onReset = null, hasActiveFilters = false }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
      {children}
      {hasActiveFilters && onReset ? (
        <button
          type="button"
          onClick={onReset}
          className="ml-auto rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
        >
          Reset filters
        </button>
      ) : null}
    </div>
  );
}

