"use client";

import { useId } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Loading } from "./Loading";
import { EmptyState } from "./EmptyState";

export function DataTable({
  caption,
  columns,
  rows,
  keyField = "id",
  loading = false,
  emptyTitle = "No items found",
  emptyDescription = "There are no records matching your criteria.",
  sortBy = null,
  sortOrder = "asc",
  onSort = null,
}) {
  const captionId = useId();

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200/80 bg-white">
        <Loading />
      </div>
    );
  }

  if (!rows || rows.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className="table-wrapper rounded-2xl border border-slate-200/80 bg-white shadow-xs"
    >
      <table className="w-full border-collapse text-left text-sm">
        <caption id={captionId} className="visually-hidden">
          {caption}
        </caption>
        <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-xs font-semibold uppercase tracking-wider text-slate-500 backdrop-blur-xs">
          <tr>
            {columns.map((col) => {
              const isSortable = Boolean(col.sortKey && onSort);
              const isActive = sortBy === col.sortKey;
              return (
                <th
                  key={col.key}
                  scope="col"
                  className={`whitespace-nowrap px-4 py-3.5 ${col.headerClassName || ""}`}
                >
                  {isSortable ? (
                    <button
                      type="button"
                      onClick={() => onSort(col.sortKey)}
                      className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-600 hover:text-slate-900"
                    >
                      {col.header}
                      {isActive ? (
                        sortOrder === "desc" ? (
                          <ArrowDown className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                        ) : (
                          <ArrowUp className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                      )}
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr
              key={row[keyField]}
              className="hover:bg-slate-50/70 transition-colors"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3.5 align-middle text-slate-700 ${col.cellClassName || ""}`}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

