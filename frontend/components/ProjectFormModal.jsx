"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Modal } from "./Modal";
import { FormField } from "./FormField";
import { PROJECT_STATUSES } from "@/utils/constants";

const projectSchema = z
  .object({
    name: z.string().trim().min(2, "Project name must be at least 2 characters."),
    description: z.string().max(4000).optional(),
    manager_id: z.string().min(1, "Select a project manager."),
    status: z.enum(["PLANNING", "ACTIVE", "ON_HOLD", "COMPLETED"]),
    start_date: z.string().min(1, "Start date is required."),
    end_date: z.string().min(1, "End date is required."),
  })
  .refine((data) => data.end_date >= data.start_date, {
    message: "End date cannot be earlier than start date.",
    path: ["end_date"],
  });

function ProjectFormBody({
  onClose,
  onSubmit,
  managers,
  developers,
  initialProject,
}) {
  const isEditing = Boolean(initialProject);
  const today = new Date().toISOString().slice(0, 10);
  const [selectedDevIds, setSelectedDevIds] = useState(
    initialProject?.members ? initialProject.members.map((m) => m.id) : []
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(projectSchema),
    defaultValues: {
      name: initialProject?.name || "",
      description: initialProject?.description || "",
      manager_id: initialProject?.manager_id || (managers[0]?.id ?? ""),
      status: initialProject?.status || "PLANNING",
      start_date: initialProject?.start_date || today,
      end_date: initialProject?.end_date || today,
    },
  });

  const toggleDev = (devId) => {
    setSelectedDevIds((prev) =>
      prev.includes(devId) ? prev.filter((id) => id !== devId) : [...prev, devId]
    );
  };

  const handleFormSubmit = async (values) => {
    await onSubmit({
      ...values,
      ...(isEditing ? {} : { developer_ids: selectedDevIds }),
    });
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4" noValidate>
      <FormField
        id="project-name"
        label="Project Name"
        required
        error={errors.name?.message}
      >
        <input
          id="project-name"
          type="text"
          autoFocus
          aria-invalid={Boolean(errors.name)}
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          {...register("name")}
        />
      </FormField>

      <FormField
        id="project-desc"
        label="Description"
        error={errors.description?.message}
      >
        <textarea
          id="project-desc"
          rows={3}
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
          {...register("description")}
        />
      </FormField>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          id="project-manager"
          label="Project Manager"
          required
          error={errors.manager_id?.message}
        >
          <select
            id="project-manager"
            aria-invalid={Boolean(errors.manager_id)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("manager_id")}
          >
            <option value="">Select a manager...</option>
            {managers.map((mgr) => (
              <option key={mgr.id} value={mgr.id}>
                {mgr.full_name} ({mgr.email})
              </option>
            ))}
          </select>
        </FormField>

        <FormField
          id="project-status"
          label="Status"
          required
          error={errors.status?.message}
        >
          <select
            id="project-status"
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("status")}
          >
            {PROJECT_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </FormField>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormField
          id="project-start"
          label="Start Date"
          required
          error={errors.start_date?.message}
        >
          <input
            id="project-start"
            type="date"
            aria-invalid={Boolean(errors.start_date)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("start_date")}
          />
        </FormField>

        <FormField
          id="project-end"
          label="End Date"
          required
          error={errors.end_date?.message}
        >
          <input
            id="project-end"
            type="date"
            aria-invalid={Boolean(errors.end_date)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("end_date")}
          />
        </FormField>
      </div>

      {!isEditing ? (
        <fieldset className="rounded-xl border border-slate-200 p-3.5">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Assign Developers ({selectedDevIds.length} selected)
          </legend>
          {developers.length === 0 ? (
            <p className="text-xs text-slate-500 py-2">
              No active developers available yet.
            </p>
          ) : (
            <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto">
              {developers.map((dev) => {
                const checked = selectedDevIds.includes(dev.id);
                return (
                  <label
                    key={dev.id}
                    htmlFor={`proj-dev-${dev.id}`}
                    className="flex items-center gap-2 rounded-lg border border-slate-100 px-2.5 py-1.5 text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      id={`proj-dev-${dev.id}`}
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDev(dev.id)}
                      className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                    />
                    <span className="truncate font-medium text-slate-800">
                      {dev.full_name}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </fieldset>
      ) : null}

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
          {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Create Project"}
        </button>
      </div>
    </form>
  );
}

export function ProjectFormModal({
  isOpen,
  onClose,
  onSubmit,
  managers = [],
  developers = [],
  initialProject = null,
}) {
  const isEditing = Boolean(initialProject);
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit Project" : "Create Project"}
      description={
        isEditing
          ? "Update project timeline, status, or assigned manager."
          : "Configure project timeline, assign a manager, and add developers."
      }
      size="lg"
    >
      <ProjectFormBody
        key={initialProject?.id || "new"}
        onClose={onClose}
        onSubmit={onSubmit}
        managers={managers}
        developers={developers}
        initialProject={initialProject}
      />
    </Modal>
  );
}
