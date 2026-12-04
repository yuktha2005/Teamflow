"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Edit3,
  Eye,
  MessageSquare,
  Play,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { projectService } from "@/services/projectService";
import { taskService } from "@/services/taskService";
import {
  ROLES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatDate,
} from "@/utils/constants";
import { SearchBar } from "./SearchBar";
import { FilterPanel } from "./FilterPanel";
import { DataTable } from "./DataTable";
import { Pagination } from "./Pagination";
import { StatusBadge } from "./StatusBadge";
import { PriorityBadge } from "./PriorityBadge";
import { ErrorMessage } from "./ErrorMessage";
import { TaskFormModal } from "./TaskFormModal";
import { ConfirmationDialog } from "./ConfirmationDialog";
import { Modal } from "./Modal";
import { FormField } from "./FormField";

export function TasksWorkspace({ title, subtitle }) {
  const { user } = useAuth();
  const toast = useToast();

  const canManageTasks =
    user?.role === ROLES.ADMIN || user?.role === ROLES.PROJECT_MANAGER;
  const isDeveloper = user?.role === ROLES.DEVELOPER;

  const [tasksData, setTasksData] = useState({
    items: [],
    total: 0,
    page: 1,
    page_size: 12,
    total_pages: 1,
  });
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortBy, setSortBy] = useState("due_date");
  const [sortOrder, setSortOrder] = useState("asc");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [deletingTask, setDeletingTask] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [submitModalTask, setSubmitModalTask] = useState(null);
  const [submitNote, setSubmitNote] = useState("");
  const [statusUpdatingId, setStatusUpdatingId] = useState(null);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await taskService.list({
        search: debouncedSearch,
        status: statusFilter,
        priority: priorityFilter,
        project_id: projectFilter,
        overdue_only: overdueOnly,
        sort_by: sortBy,
        sort_order: sortOrder,
        page,
        page_size: 12,
      });
      setTasksData(data);
    } catch (err) {
      setError(err.message || "Failed to load tasks.");
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    statusFilter,
    priorityFilter,
    projectFilter,
    overdueOnly,
    sortBy,
    sortOrder,
    page,
  ]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadTasks();
    });
    return () => {
      active = false;
    };
  }, [loadTasks]);

  useEffect(() => {
    projectService
      .list({ page: 1, page_size: 100 })
      .then((res) => setProjects(res.items || []))
      .catch(() => setProjects([]));
  }, []);

  const handleSort = (colKey) => {
    if (sortBy === colKey) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(colKey);
      setSortOrder("asc");
    }
    setPage(1);
  };

  const handleSaveTask = async (payload) => {
    try {
      if (editingTask) {
        await taskService.update(editingTask.id, payload);
        toast.success("Task updated successfully.");
      } else {
        await taskService.create(payload);
        toast.success("Task created and assigned.");
      }
      setFormOpen(false);
      setEditingTask(null);
      loadTasks();
    } catch (err) {
      toast.error(err.message || "Unable to save task.");
      throw err;
    }
  };

  const handleDeleteTask = async () => {
    if (!deletingTask) return;
    setDeleteLoading(true);
    try {
      await taskService.remove(deletingTask.id);
      toast.success("Task deleted.");
      setDeletingTask(null);
      loadTasks();
    } catch (err) {
      toast.error(err.message || "Failed to delete task.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleStartTask = async (task) => {
    setStatusUpdatingId(task.id);
    try {
      await taskService.updateStatus(task.id, { status: "IN_PROGRESS" });
      toast.success(`Started "${task.title}".`);
      loadTasks();
    } catch (err) {
      toast.error(err.message || "Could not start task.");
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const handleSubmitForReview = async (e) => {
    e.preventDefault();
    if (!submitModalTask) return;
    setStatusUpdatingId(submitModalTask.id);
    try {
      await taskService.updateStatus(submitModalTask.id, {
        status: "IN_REVIEW",
        comment: submitNote.trim() || null,
      });
      toast.success("Task submitted for Project Manager review.");
      setSubmitModalTask(null);
      setSubmitNote("");
      loadTasks();
    } catch (err) {
      toast.error(err.message || "Could not submit task for review.");
    } finally {
      setStatusUpdatingId(null);
    }
  };

  const hasFilters = Boolean(
    search || statusFilter || priorityFilter || projectFilter || overdueOnly
  );

  const columns = [
    {
      key: "title",
      header: "Task",
      render: (row) => (
        <div className="min-w-[200px]">
          <Link
            href={`/tasks/${row.id}`}
            className="font-semibold text-slate-900 hover:text-indigo-600 transition-colors"
          >
            {row.title}
          </Link>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
            <span>{row.project?.name || "Project"}</span>
            {row.comment_count > 0 ? (
              <span className="inline-flex items-center gap-1 text-slate-500">
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                {row.comment_count}
              </span>
            ) : null}
          </div>
        </div>
      ),
    },
    ...(isDeveloper
      ? []
      : [
          {
            key: "assignee",
            header: "Assignee",
            render: (row) => (
              <span className="text-sm font-medium text-slate-700 whitespace-nowrap">
                {row.assignee?.full_name || "Unassigned"}
              </span>
            ),
          },
        ]),
    {
      key: "priority",
      header: "Priority",
      sortKey: "priority",
      render: (row) => <PriorityBadge priority={row.priority} />,
    },
    {
      key: "status",
      header: "Status",
      sortKey: "status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "due_date",
      header: "Due Date",
      sortKey: "due_date",
      render: (row) => (
        <div className="whitespace-nowrap">
          <span
            className={`text-sm font-medium ${
              row.is_overdue ? "text-rose-600 font-semibold" : "text-slate-700"
            }`}
          >
            {formatDate(row.due_date)}
          </span>
          {row.is_overdue ? (
            <span className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-rose-600">
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
              Overdue
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => (
        <div className="flex items-center gap-1.5 whitespace-nowrap">
          <Link
            href={`/tasks/${row.id}`}
            aria-label={`View task ${row.title}`}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Details
          </Link>

          {isDeveloper && row.status === "PENDING" ? (
            <button
              type="button"
              disabled={statusUpdatingId === row.id}
              onClick={() => handleStartTask(row)}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
            >
              <Play className="h-3 w-3" aria-hidden="true" />
              Start
            </button>
          ) : null}

          {isDeveloper && row.status === "IN_PROGRESS" ? (
            <button
              type="button"
              disabled={statusUpdatingId === row.id}
              onClick={() => {
                setSubmitModalTask(row);
                setSubmitNote("");
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              <Send className="h-3 w-3" aria-hidden="true" />
              Submit Review
            </button>
          ) : null}

          {canManageTasks && row.status === "IN_REVIEW" ? (
            <Link
              href={`/tasks/${row.id}`}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
              Review
            </Link>
          ) : null}

          {canManageTasks ? (
            <>
              <button
                type="button"
                aria-label={`Edit task ${row.title}`}
                onClick={() => {
                  setEditingTask(row);
                  setFormOpen(true);
                }}
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label={`Delete task ${row.title}`}
                onClick={() => setDeletingTask(row)}
                className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
        </div>
        {canManageTasks ? (
          <button
            type="button"
            onClick={() => {
              setEditingTask(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Task
          </button>
        ) : null}
      </div>

      <FilterPanel
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch("");
          setStatusFilter("");
          setPriorityFilter("");
          setProjectFilter("");
          setOverdueOnly(false);
          setPage(1);
        }}
      >
        <SearchBar
          id="task-search"
          value={search}
          onChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          placeholder="Search tasks by title..."
          label="Search tasks"
        />

        <select
          id="task-filter-status"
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
          {TASK_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <select
          id="task-filter-priority"
          name="priority"
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
        >
          <option value="">All Priorities</option>
          {TASK_PRIORITIES.map((p) => (
            <option key={p.value} value={p.value}>
              {p.label}
            </option>
          ))}
        </select>

        <select
          id="task-filter-project"
          name="project_id"
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 max-w-[200px]"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <label htmlFor="task-filter-overdue" className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm font-medium text-slate-700 cursor-pointer">
          <input
            id="task-filter-overdue"
            name="overdue_only"
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => {
              setOverdueOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 rounded border-slate-300 text-rose-600"
          />
          Overdue only
        </label>
      </FilterPanel>

      <ErrorMessage message={error} onRetry={loadTasks} />

      <DataTable
        caption="TeamFlow task list"
        columns={columns}
        rows={tasksData.items}
        loading={loading}
        sortBy={sortBy}
        sortOrder={sortOrder}
        onSort={handleSort}
        emptyTitle="No matching tasks"
        emptyDescription={
          hasFilters
            ? "No tasks match your active search or filter settings."
            : "No tasks have been assigned yet."
        }
      />

      <Pagination
        page={tasksData.page}
        totalPages={tasksData.total_pages}
        total={tasksData.total}
        pageSize={tasksData.page_size}
        onPageChange={setPage}
      />

      {canManageTasks ? (
        <TaskFormModal
          isOpen={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingTask(null);
          }}
          onSubmit={handleSaveTask}
          projects={projects}
          initialTask={editingTask}
        />
      ) : null}

      <ConfirmationDialog
        isOpen={Boolean(deletingTask)}
        onClose={() => setDeletingTask(null)}
        onConfirm={handleDeleteTask}
        loading={deleteLoading}
        title="Delete Task"
        message={`Are you sure you want to permanently delete "${deletingTask?.title}"? Comments and activity logs for this task will also be removed.`}
        confirmLabel="Delete Task"
      />

      <Modal
        isOpen={Boolean(submitModalTask)}
        onClose={() => setSubmitModalTask(null)}
        title="Submit Work for Review"
        description={submitModalTask ? `Task: ${submitModalTask.title}` : null}
      >
        <form onSubmit={handleSubmitForReview} className="space-y-4">
          <FormField
            id="submit-review-note"
            label="Submission Summary (Optional)"
            hint="Share implementation notes or test verification for your Project Manager."
          >
            <textarea
              id="submit-review-note"
              rows={3}
              autoFocus
              value={submitNote}
              onChange={(e) => setSubmitNote(e.target.value)}
              placeholder="Completed feature implementation and verified edge cases."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            />
          </FormField>
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setSubmitModalTask(null)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={Boolean(statusUpdatingId)}
              className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {statusUpdatingId ? "Submitting..." : "Submit for Review"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
