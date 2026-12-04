"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Eye,
  Inbox,
  MessageSquare,
  RotateCcw,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Loading } from "@/components/Loading";
import { EmptyState } from "@/components/EmptyState";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Pagination } from "@/components/Pagination";
import { PriorityBadge } from "@/components/PriorityBadge";
import { StatusBadge } from "@/components/StatusBadge";
import { ReviewDecisionModal } from "@/components/ReviewDecisionModal";
import { useToast } from "@/context/ToastContext";
import { reviewService } from "@/services/dashboardService";
import { projectService } from "@/services/projectService";
import { taskService } from "@/services/taskService";
import { ROLES, formatDate, formatDateTime } from "@/utils/constants";

export default function SmartReviewInboxPage() {
  const toast = useToast();

  const [reviewsData, setReviewsData] = useState({
    items: [],
    total: 0,
    page: 1,
    page_size: 12,
    total_pages: 1,
  });
  const [projects, setProjects] = useState([]);
  const [projectFilter, setProjectFilter] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [commentsByTask, setCommentsByTask] = useState({});
  const [modalState, setModalState] = useState({
    open: false,
    task: null,
    decision: "APPROVE",
  });

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await reviewService.list({
        project_id: projectFilter,
        page,
        page_size: 12,
      });
      setReviewsData(data);

      // Eagerly load comments for the visible review items so PM can read developer notes inline
      const commentEntries = await Promise.all(
        (data.items || []).map(async (item) => {
          try {
            const comments = await taskService.listComments(item.id);
            return [item.id, comments];
          } catch {
            return [item.id, []];
          }
        })
      );
      setCommentsByTask(Object.fromEntries(commentEntries));
    } catch (err) {
      setError(err.message || "Failed to load review inbox.");
    } finally {
      setLoading(false);
    }
  }, [projectFilter, page]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadReviews();
    });
    return () => {
      active = false;
    };
  }, [loadReviews]);

  useEffect(() => {
    projectService
      .list({ page_size: 100 })
      .then((res) => setProjects(res.items || []))
      .catch(() => {});
  }, []);

  const handleConfirmReview = async (payload) => {
    if (!modalState.task) return;
    await reviewService.submitDecision(modalState.task.id, payload);
    toast.success(
      payload.decision === "APPROVE"
        ? `Approved "${modalState.task.title}" as Completed.`
        : `Returned "${modalState.task.title}" to In Progress with feedback.`
    );
    setModalState({ open: false, task: null, decision: "APPROVE" });
    loadReviews();
  };

  return (
    <AppShell
      allowedRoles={[ROLES.PROJECT_MANAGER, ROLES.ADMIN]}
      sectionLabel="Smart Review Inbox"
    >
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Smart Review Inbox
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Inspect submitted developer work, review comments, and approve or return tasks.
            </p>
          </div>
          <select
            id="review-filter-project"
            name="project_id"
            aria-label="Filter review inbox by project"
            value={projectFilter}
            onChange={(e) => {
              setProjectFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <ErrorMessage message={error} onRetry={loadReviews} />

        {loading ? (
          <Loading label="Loading submissions awaiting review..." />
        ) : reviewsData.items.length === 0 ? (
          <EmptyState
            icon={Inbox}
            title="Review inbox is clear"
            description="No tasks are currently waiting in IN_REVIEW status."
          />
        ) : (
          <div className="space-y-4">
            {reviewsData.items.map((task) => {
              const comments = commentsByTask[task.id] || [];
              const latestComment =
                comments.length > 0 ? comments[comments.length - 1] : null;
              return (
                <article
                  key={task.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={task.status} />
                        <PriorityBadge priority={task.priority} />
                        <span className="text-xs font-medium text-slate-500">
                          {task.project?.name}
                        </span>
                      </div>
                      <Link
                        href={`/tasks/${task.id}`}
                        className="block text-lg font-bold text-slate-900 hover:text-indigo-600"
                      >
                        {task.title}
                      </Link>
                      <p className="text-sm text-slate-600">
                        {task.description || "No task description."}
                      </p>
                      <p className="text-xs text-slate-500">
                        Submitted by{" "}
                        <strong className="text-slate-800">
                          {task.assignee?.full_name || "Developer"}
                        </strong>{" "}
                        · Due {formatDate(task.due_date)}
                        {task.is_overdue ? (
                          <span className="ml-2 font-semibold text-rose-600">
                            (Overdue)
                          </span>
                        ) : null}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        href={`/tasks/${task.id}`}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        Full Thread
                      </Link>
                      <button
                        type="button"
                        onClick={() =>
                          setModalState({
                            open: true,
                            task,
                            decision: "RETURN",
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Return with Feedback
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setModalState({
                            open: true,
                            task,
                            decision: "APPROVE",
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Approve Completed
                      </button>
                    </div>
                  </div>

                  {latestComment ? (
                    <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                          <MessageSquare className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
                          Latest note from {latestComment.author?.full_name || "User"}
                        </span>
                        <span>{formatDateTime(latestComment.created_at)}</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-700">{latestComment.message}</p>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}

        <Pagination
          page={reviewsData.page}
          totalPages={reviewsData.total_pages}
          total={reviewsData.total}
          pageSize={reviewsData.page_size}
          onPageChange={setPage}
        />

        <ReviewDecisionModal
          isOpen={modalState.open}
          onClose={() =>
            setModalState({ open: false, task: null, decision: "APPROVE" })
          }
          task={modalState.task}
          decision={modalState.decision}
          onConfirm={handleConfirmReview}
        />
      </div>
    </AppShell>
  );
}
