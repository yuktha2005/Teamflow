"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Edit3, Eye, Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SearchBar } from "@/components/SearchBar";
import { FilterPanel } from "@/components/FilterPanel";
import { Pagination } from "@/components/Pagination";
import { Loading } from "@/components/Loading";
import { EmptyState } from "@/components/EmptyState";
import { ErrorMessage } from "@/components/ErrorMessage";
import { HealthBadge, ProjectStatusBadge } from "@/components/StatusBadge";
import { ProjectFormModal } from "@/components/ProjectFormModal";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { projectService } from "@/services/projectService";
import { userService } from "@/services/userService";
import { PROJECT_STATUSES, ROLES, formatDate } from "@/utils/constants";

export default function AdminProjectsPage() {
  const toast = useToast();

  const [projectsData, setProjectsData] = useState({
    items: [],
    total: 0,
    page: 1,
    page_size: 9,
    total_pages: 1,
  });
  const [managers, setManagers] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [managerFilter, setManagerFilter] = useState("");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await projectService.list({
        search: debouncedSearch,
        status: statusFilter,
        manager_id: managerFilter,
        page,
        page_size: 9,
      });
      setProjectsData(data);
    } catch (err) {
      setError(err.message || "Failed to load projects.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, managerFilter, page]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadProjects();
    });
    return () => {
      active = false;
    };
  }, [loadProjects]);

  useEffect(() => {
    Promise.all([
      userService.list({ role: "PROJECT_MANAGER", is_active: true, page_size: 100 }),
      userService.list({ role: "DEVELOPER", is_active: true, page_size: 100 }),
    ])
      .then(([mgrRes, devRes]) => {
        setManagers(mgrRes.items || []);
        setDevelopers(devRes.items || []);
      })
      .catch(() => {});
  }, []);

  const handleSaveProject = async (payload) => {
    try {
      if (editingProject) {
        await projectService.update(editingProject.id, payload);
        toast.success("Project updated successfully.");
      } else {
        await projectService.create(payload);
        toast.success("Project created successfully.");
      }
      setFormOpen(false);
      setEditingProject(null);
      loadProjects();
    } catch (err) {
      toast.error(err.message || "Failed to save project.");
      throw err;
    }
  };

  const handleDeleteProject = async () => {
    if (!deletingProject) return;
    setDeleteLoading(true);
    try {
      await projectService.remove(deletingProject.id);
      toast.success("Project deleted.");
      setDeletingProject(null);
      loadProjects();
    } catch (err) {
      toast.error(err.message || "Failed to delete project.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const hasFilters = Boolean(search || statusFilter || managerFilter);

  return (
    <AppShell allowedRoles={[ROLES.ADMIN]} sectionLabel="Project Administration">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Project Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Create projects, assign Project Managers, onboard developers, and track Project Pulse.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingProject(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Project
          </button>
        </div>

        <FilterPanel
          hasActiveFilters={hasFilters}
          onReset={() => {
            setSearch("");
            setStatusFilter("");
            setManagerFilter("");
            setPage(1);
          }}
        >
          <SearchBar
            id="project-search"
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search projects by name..."
            label="Search projects"
          />

          <select
            id="admin-project-filter-status"
            name="status"
            aria-label="Filter by project status"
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

          <select
            id="admin-project-filter-manager"
            name="manager_id"
            aria-label="Filter by project manager"
            value={managerFilter}
            onChange={(e) => {
              setManagerFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
          >
            <option value="">All Project Managers</option>
            {managers.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name}
              </option>
            ))}
          </select>
        </FilterPanel>

        <ErrorMessage message={error} onRetry={loadProjects} />

        {loading ? (
          <Loading label="Loading projects..." />
        ) : projectsData.items.length === 0 ? (
          <EmptyState
            title="No projects found"
            description="Create a project or adjust your filters."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {projectsData.items.map((project) => {
              const pulse = project.pulse;
              return (
                <article
                  key={project.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/projects/${project.id}`}
                        className="text-base font-bold text-slate-900 hover:text-indigo-600 line-clamp-1"
                      >
                        {project.name}
                      </Link>
                      {pulse ? <HealthBadge label={pulse.health_label} /> : null}
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <ProjectStatusBadge status={project.status} />
                      <span className="text-xs text-slate-500">
                        {project.member_count} developers
                      </span>
                    </div>
                    <p className="mt-3 text-sm text-slate-600 line-clamp-2">
                      {project.description || "No project description provided."}
                    </p>
                  </div>

                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Manager:{" "}
                        <strong className="text-slate-800">
                          {project.manager?.full_name || "Unassigned"}
                        </strong>
                      </span>
                      <span>
                        {formatDate(project.start_date)} – {formatDate(project.end_date)}
                      </span>
                    </div>

                    {pulse ? (
                      <div>
                        <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                          <span>Progress ({pulse.completed_tasks}/{pulse.total_tasks} tasks)</span>
                          <span>{pulse.completion_percentage}%</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${Math.min(100, pulse.completion_percentage)}%` }}
                          />
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Link
                        href={`/projects/${project.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        Open Workspace
                      </Link>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Edit ${project.name}`}
                          onClick={() => {
                            setEditingProject(project);
                            setFormOpen(true);
                          }}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${project.name}`}
                          onClick={() => setDeletingProject(project)}
                          className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <Pagination
          page={projectsData.page}
          totalPages={projectsData.total_pages}
          total={projectsData.total}
          pageSize={projectsData.page_size}
          onPageChange={setPage}
        />

        <ProjectFormModal
          isOpen={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingProject(null);
          }}
          onSubmit={handleSaveProject}
          managers={managers}
          developers={developers}
          initialProject={editingProject}
        />

        <ConfirmationDialog
          isOpen={Boolean(deletingProject)}
          onClose={() => setDeletingProject(null)}
          onConfirm={handleDeleteProject}
          loading={deleteLoading}
          title="Delete Project"
          message={`Deleting "${deletingProject?.name}" will permanently delete all tasks, comments, and activity logs in this project.`}
          confirmLabel="Delete Project"
        />
      </div>
    </AppShell>
  );
}
