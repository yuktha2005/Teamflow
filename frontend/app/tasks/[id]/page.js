"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  History,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  User,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Loading } from "@/components/Loading";
import { ErrorMessage } from "@/components/ErrorMessage";
import { PriorityBadge } from "@/components/PriorityBadge";
import { RoleBadge, StatusBadge } from "@/components/StatusBadge";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { ReviewDecisionModal } from "@/components/ReviewDecisionModal";
import { Modal } from "@/components/Modal";
import { FormField } from "@/components/FormField";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { taskService } from "@/services/taskService";
import { reviewService } from "@/services/dashboardService";
import { ROLES, formatDate, formatDateTime } from "@/utils/constants";

export default function TaskDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const isDeveloper = user?.role === ROLES.DEVELOPER;
  const canReview =
    user?.role === ROLES.PROJECT_MANAGER || user?.role === ROLES.ADMIN;

  const [task, setTask] = useState(null);
  const [comments, setComments] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [commentText, setCommentText] = useState("");
  const [postingComment, setPostingComment] = useState(false);

  const [statusLoading, setStatusLoading] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [submitNote, setSubmitNote] = useState("");

  const [reviewModal, setReviewModal] = useState({
    open: false,
    decision: "APPROVE",
  });

  const loadTaskDetails = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [taskRes, commentsRes, actRes] = await Promise.all([
        taskService.get(id),
        taskService.listComments(id),
        taskService.listActivity(id),
      ]);
      setTask(taskRes);
      setComments(commentsRes || []);
      setActivity(actRes || []);
    } catch (err) {
      setError(err.message || "Failed to load task details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadTaskDetails();
    });
    return () => {
      active = false;
    };
  }, [loadTaskDetails]);

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setPostingComment(true);
    try {
      await taskService.addComment(id, commentText.trim());
      setCommentText("");
      toast.success("Comment posted.");
      loadTaskDetails();
    } catch (err) {
      toast.error(err.message || "Failed to post comment.");
    } finally {
      setPostingComment(false);
    }
  };

  const handleStartTask = async () => {
    setStatusLoading(true);
    try {
      await taskService.updateStatus(id, { status: "IN_PROGRESS" });
      toast.success("Task moved to In Progress.");
      loadTaskDetails();
    } catch (err) {
      toast.error(err.message || "Failed to update task status.");
    } finally {
      setStatusLoading(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    setStatusLoading(true);
    try {
      await taskService.updateStatus(id, {
        status: "IN_REVIEW",
        comment: submitNote.trim() || null,
      });
      toast.success("Submitted task for review.");
      setSubmitModalOpen(false);
      setSubmitNote("");
      loadTaskDetails();
    } catch (err) {
      toast.error(err.message || "Failed to submit task.");
    } finally {
      setStatusLoading(false);
    }
  };

  const handleReviewDecision = async (payload) => {
    await reviewService.submitDecision(id, payload);
    toast.success(
      payload.decision === "APPROVE"
        ? "Task approved and marked Completed."
        : "Task returned to In Progress with feedback."
    );
    setReviewModal({ open: false, decision: "APPROVE" });
    loadTaskDetails();
  };

  const backHref =
    user?.role === ROLES.ADMIN
      ? "/admin/tasks"
      : user?.role === ROLES.PROJECT_MANAGER
      ? "/manager/tasks"
      : "/developer/tasks";

  return (
    <AppShell sectionLabel="Task Details">
      <div className="space-y-6">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Tasks
        </Link>

        <ErrorMessage message={error} onRetry={loadTaskDetails} />

        {loading ? (
          <Loading label="Loading task workspace..." />
        ) : task ? (
          <>
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={task.status} />
                    <PriorityBadge priority={task.priority} />
                    {task.is_overdue ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
                        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                        Overdue
                      </span>
                    ) : null}
                  </div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    {task.title}
                  </h1>
                  <p className="text-sm text-slate-600 max-w-3xl whitespace-pre-line">
                    {task.description || "No detailed description provided."}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isDeveloper && task.status === "PENDING" ? (
                    <button
                      type="button"
                      disabled={statusLoading}
                      onClick={handleStartTask}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
                    >
                      <Play className="h-4 w-4" aria-hidden="true" />
                      Start Task
                    </button>
                  ) : null}

                  {isDeveloper && task.status === "IN_PROGRESS" ? (
                    <button
                      type="button"
                      disabled={statusLoading}
                      onClick={() => setSubmitModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      Submit for Review
                    </button>
                  ) : null}

                  {canReview && task.status === "IN_REVIEW" ? (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setReviewModal({ open: true, decision: "RETURN" })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <RotateCcw className="h-4 w-4" aria-hidden="true" />
                        Return for Revision
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setReviewModal({ open: true, decision: "APPROVE" })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Approve Completed
                      </button>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border-t border-slate-100 pt-5 text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold uppercase text-slate-500">Project</p>
                  <Link
                    href={`/projects/${task.project_id}`}
                    className="mt-1 block text-sm font-bold text-indigo-600 hover:text-indigo-700"
                  >
                    {task.project?.name || "View Project"}
                  </Link>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold uppercase text-slate-500">Assigned Developer</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {task.assignee?.full_name || "Unassigned"}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold uppercase text-slate-500">Schedule</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {task.start_date ? `${formatDate(task.start_date)} → ` : "Due "}
                    {formatDate(task.due_date)}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="font-semibold uppercase text-slate-500">Last Updated</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {formatDateTime(task.updated_at)}
                  </p>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs flex flex-col justify-between gap-5">
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    <h2 className="text-base font-bold text-slate-900">
                      Comments &amp; Feedback ({comments.length})
                    </h2>
                  </div>

                  {comments.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
                      No comments yet. Start the discussion below.
                    </p>
                  ) : (
                    <ul className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                      {comments.map((c) => (
                        <li
                          key={c.id}
                          className="rounded-xl border border-slate-100 bg-slate-50/80 p-3.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-bold text-slate-900">
                                {c.author?.full_name || "User"}
                              </span>
                              {c.author?.role ? (
                                <RoleBadge role={c.author.role} />
                              ) : null}
                            </div>
                            <time className="text-xs text-slate-500">
                              {formatDateTime(c.created_at)}
                            </time>
                          </div>
                          <p className="mt-2 text-sm text-slate-700 whitespace-pre-line">
                            {c.message}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <form onSubmit={handleAddComment} className="space-y-3 border-t border-slate-100 pt-4">
                  <FormField id="new-comment" label="Add a Comment">
                    <textarea
                      id="new-comment"
                      rows={3}
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Write a progress update or feedback response..."
                      className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                    />
                  </FormField>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={postingComment || !commentText.trim()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      {postingComment ? "Posting..." : "Post Comment"}
                    </button>
                  </div>
                </form>
              </section>

              <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                <div className="mb-4 flex items-center gap-2">
                  <History className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                  <h2 className="text-base font-bold text-slate-900">
                    Activity Timeline ({activity.length})
                  </h2>
                </div>
                <div className="max-h-[520px] overflow-y-auto pr-1">
                  <ActivityTimeline items={activity} />
                </div>
              </section>
            </div>
          </>
        ) : null}

        <Modal
          isOpen={submitModalOpen}
          onClose={() => setSubmitModalOpen(false)}
          title="Submit Task for Review"
          description={task ? `Task: ${task.title}` : null}
        >
          <form onSubmit={handleSubmitReview} className="space-y-4">
            <FormField
              id="detail-submit-note"
              label="Submission Note (Optional)"
              hint="Summarize completed work or verification checks for your Project Manager."
            >
              <textarea
                id="detail-submit-note"
                rows={3}
                autoFocus
                value={submitNote}
                onChange={(e) => setSubmitNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              />
            </FormField>
            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSubmitModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={statusLoading}
                className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {statusLoading ? "Submitting..." : "Submit for Review"}
              </button>
            </div>
          </form>
        </Modal>

        <ReviewDecisionModal
          isOpen={reviewModal.open}
          onClose={() => setReviewModal({ open: false, decision: "APPROVE" })}
          task={task}
          decision={reviewModal.decision}
          onConfirm={handleReviewDecision}
        />
      </div>
    </AppShell>
  );
}
