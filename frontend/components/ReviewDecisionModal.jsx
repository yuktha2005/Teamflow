"use client";

import { useState } from "react";
import { Modal } from "./Modal";
import { FormField } from "./FormField";

function ReviewDecisionBody({ decision, onClose, onConfirm }) {
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const isApprove = decision === "APPROVE";

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isApprove && !feedback.trim()) {
      setError("Please provide actionable feedback when returning a task for revision.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm({
        decision,
        feedback: feedback.trim() || null,
      });
    } catch (err) {
      setError(err.message || "Failed to submit review.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <FormField
        id="review-feedback"
        label={isApprove ? "Approval Note (Optional)" : "Revision Feedback"}
        required={!isApprove}
        hint={
          isApprove
            ? "Approving moves this task to Completed status."
            : "Returning moves this task back to In Progress with your comment."
        }
        error={error}
      >
        <textarea
          id="review-feedback"
          rows={4}
          autoFocus
          value={feedback}
          onChange={(e) => {
            setFeedback(e.target.value);
            if (error) setError(null);
          }}
          placeholder={
            isApprove
              ? "Great job! Verified and approved."
              : "Describe what needs to be updated before resubmission..."
          }
          aria-invalid={Boolean(error)}
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
        />
      </FormField>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
        <button
          type="button"
          disabled={submitting}
          onClick={onClose}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={submitting}
          className={`rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-50 ${
            isApprove
              ? "bg-emerald-600 hover:bg-emerald-700"
              : "bg-amber-600 hover:bg-amber-700"
          }`}
        >
          {submitting
            ? "Submitting..."
            : isApprove
            ? "Approve as Completed"
            : "Return to Developer"}
        </button>
      </div>
    </form>
  );
}

export function ReviewDecisionModal({
  isOpen,
  onClose,
  task,
  decision,
  onConfirm,
}) {
  const isApprove = decision === "APPROVE";
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isApprove ? "Approve & Complete Task" : "Return Task for Revision"}
      description={task ? `Task: ${task.title}` : null}
    >
      <ReviewDecisionBody
        key={`${task?.id || "none"}-${decision}`}
        decision={decision}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </Modal>
  );
}
