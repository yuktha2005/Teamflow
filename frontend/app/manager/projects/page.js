"use client";

import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SearchBar } from "@/components/SearchBar";
import { FilterPanel } from "@/components/FilterPanel";
import { Pagination } from "@/components/Pagination";
import { Loading } from "@/components/Loading";
import { EmptyState } from "@/components/EmptyState";
import { ErrorMessage } from "@/components/ErrorMessage";
import { ProjectPulseCard } from "@/components/ProjectPulseCard";
import { useDebounce } from "@/hooks/useDebounce";
import { projectService } from "@/services/projectService";
import { PROJECT_STATUSES, ROLES } from "@/utils/constants";

export default function ManagerProjectsPage() {
  const [projectsData, setProjectsData] = useState({
    items: [],
    total: 0,
    page: 1,
    page_size: 9,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await projectService.list({
        search: debouncedSearch,
        status: statusFilter,
        page,
        page_size: 9,
      });
      setProjectsData(data);
    } catch (err) {
      setError(err.message || "Failed to load assigned projects.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, page]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadProjects();
    });
    return () => {
      active = false;
    };
  }, [loadProjects]);

  return (
    <AppShell allowedRoles={[ROLES.PROJECT_MANAGER]} sectionLabel="Assigned Projects">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Assigned Projects
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Monitor Project Pulse health, developer roster, and task delivery for your projects.
          </p>
        </div>

        <FilterPanel
          hasActiveFilters={Boolean(search || statusFilter)}
          onReset={() => {
            setSearch("");
            setStatusFilter("");
            setPage(1);
          }}
        >
          <SearchBar
            id="pm-project-search"
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search assigned projects..."
            label="Search assigned projects"
          />
          <select
            id="pm-project-filter-status"
            name="status"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
          >
            <option value="">All Statuses</option>
            {PROJECT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </FilterPanel>

        <ErrorMessage message={error} onRetry={loadProjects} />

        {loading ? (
          <Loading label="Loading assigned projects..." />
        ) : projectsData.items.length === 0 ? (
          <EmptyState
            title="No assigned projects"
            description="No projects assigned to you match the current filters."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {projectsData.items.map((project) => (
              <ProjectPulseCard key={project.id} project={project} />
            ))}
          </div>
        )}

        <Pagination
          page={projectsData.page}
          totalPages={projectsData.total_pages}
          total={projectsData.total}
          pageSize={projectsData.page_size}
          onPageChange={setPage}
        />
      </div>
    </AppShell>
  );
}
