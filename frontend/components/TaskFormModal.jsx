"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Modal } from "./Modal";
import { FormField } from "./FormField";
import { projectService } from "@/services/projectService";
import { TASK_PRIORITIES } from "@/utils/constants";

const taskSchema = z
  .object({
    title: z.string().trim().min(2, "Title must be at least 2 characters."),
    description: z.string().max(4000).optional(),
    project_id: z.string().min(1, "Select a project."),
    assigned_to: z.string().min(1, "Select a developer belonging to this project."),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]),
    start_date: z.string().optional(),
    due_date: z.string().min(1, "Due date is required."),
  })
  .refine(
    (data) => !data.start_date || data.due_date >= data.start_date,
    {
      message: "Due date cannot be earlier than start date.",
      path: ["due_date"],
    }
  );

function TaskFormBody({
  onClose,
  onSubmit,
  projects,
  initialTask,
  lockedProjectId,
}) {
  const isEditing = Boolean(initialTask);
  const today = new Date().toISOString().slice(0, 10);
  const defaultProject =
    initialTask?.project_id || lockedProjectId || projects[0]?.id || "";
  const [members, setMembers] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(defaultProject);
  const [loadingMembers, setLoadingMembers] = useState(Boolean(defaultProject));

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: {
      title: initialTask?.title || "",
      description: initialTask?.description || "",
      project_id: defaultProject,
      assigned_to: initialTask?.assigned_to || "",
      priority: initialTask?.priority || "MEDIUM",
      start_date: initialTask?.start_date || today,
      due_date: initialTask?.due_date || today,
    },
  });

  useEffect(() => {
    if (!selectedProjectId) return;
    let cancelled = false;
    projectService
      .get(selectedProjectId)
      .then((detail) => {
        if (cancelled) return;
        const devs = detail.members || [];
        setMembers(devs);
        if (!isEditing) {
          setValue("assigned_to", devs[0]?.id || "");
        }
      })
      .catch(() => {
        if (!cancelled) setMembers([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMembers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedProjectId, isEditing, setValue]);

  const handleFormSubmit = async (values) => {
    const payload = {
      ...values,
      start_date: values.start_date || null,
    };
    if (isEditing) {
      delete payload.project_id;
    }
    await onSubmit(payload);
  };

  const projectRegister = register("project_id", {
    onChange: (e) => {
      setSelectedProjectId(e.target.value);
      setLoadingMembers(Boolean(e.target.value));
      if (!e.target.value) setMembers([]);
    },
  });

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4" noValidate>
      <FormField
        id="task-title"
        label="Task Title"
        required
        error={errors.title?.message}
      >
        <input
          id="task-title"
          type="text"
          autoFocus
          aria-invalid={Boolean(errors.title)}
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          {...register("title")}
        />
      </FormField>

      <FormField
        id="task-description"
        label="Description"
        error={errors.description?.message}
      >
        <textarea
          id="task-description"
          rows={3}
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          {...register("description")}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          id="task-project"
          label="Project"
          required
          error={errors.project_id?.message}
        >
          <select
            id="task-project"
            disabled={isEditing || Boolean(lockedProjectId)}
            aria-invalid={Boolean(errors.project_id)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 disabled:bg-slate-100 focus:border-indigo-500 focus:outline-none"
            {...projectRegister}
          >
            <option value="">Select a project...</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id="task-assignee"
          label="Assign Developer"
          required
          hint={
            loadingMembers
              ? "Loading project members..."
              : members.length === 0 && selectedProjectId
              ? "Add developers to this project first."
              : null
          }
          error={errors.assigned_to?.message}
        >
          <select
            id="task-assignee"
            aria-invalid={Boolean(errors.assigned_to)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("assigned_to")}
          >
            <option value="">Select a developer...</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.full_name} ({m.email})
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FormField
          id="task-priority"
          label="Priority"
          required
          error={errors.priority?.message}
        >
          <select
            id="task-priority"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("priority")}
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id="task-start"
          label="Start Date"
          error={errors.start_date?.message}
        >
          <input
            id="task-start"
            type="date"
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("start_date")}
          />
        </FormField>

        <FormField
          id="task-due"
          label="Due Date"
          required
          error={errors.due_date?.message}
        >
          <input
            id="task-due"
            type="date"
            aria-invalid={Boolean(errors.due_date)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("due_date")}
          />
        </FormField>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
        >
          {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Create Task"}
        </button>
      </div>
    </form>
  );
}

export function TaskFormModal({
  isOpen,
  onClose,
  onSubmit,
  projects = [],
  initialTask = null,
  lockedProjectId = null,
}) {
  const isEditing = Boolean(initialTask);
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Task" : "Create Task"}
      description={
        isEditing
          ? "Update task priority, deadline, or assigned developer."
          : "Assign a new task to a developer within the selected project."
      }
      size="lg"
    >
      <TaskFormBody
        key={`${initialTask?.id || "new"}-${lockedProjectId || "any"}`}
        onClose={onClose}
        onSubmit={onSubmit}
        projects={projects}
        initialTask={initialTask}
        lockedProjectId={lockedProjectId}
      />
    </Modal>
  );
}
