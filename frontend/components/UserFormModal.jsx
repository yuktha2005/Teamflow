"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Modal } from "./Modal";
import { FormField } from "./FormField";

const createUserSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  role: z.enum(["ADMIN", "PROJECT_MANAGER", "DEVELOPER"]),
  is_active: z.boolean(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .regex(/[A-Za-z]/, "Include at least one letter.")
    .regex(/\d/, "Include at least one number."),
});

const editUserSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().email("Enter a valid email address."),
  role: z.enum(["ADMIN", "PROJECT_MANAGER", "DEVELOPER"]),
  is_active: z.boolean(),
  password: z
    .string()
    .optional()
    .refine(
      (val) => !val || (val.length >= 8 && /[A-Za-z]/.test(val) && /\d/.test(val)),
      "New password must be 8+ characters with at least one letter and one number."
    ),
});

export function UserFormModal({ isOpen, onClose, onSubmit, initialUser = null }) {
  const isEditing = Boolean(initialUser);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(isEditing ? editUserSchema : createUserSchema),
    defaultValues: {
      full_name: "",
      email: "",
      role: "DEVELOPER",
      is_active: true,
      password: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        full_name: initialUser?.full_name || "",
        email: initialUser?.email || "",
        role: initialUser?.role || "DEVELOPER",
        is_active: initialUser ? Boolean(initialUser.is_active) : true,
        password: "",
      });
    }
  }, [isOpen, initialUser, reset]);

  const handleFormSubmit = async (values) => {
    const payload = { ...values };
    if (isEditing && !payload.password) {
      delete payload.password;
    }
    await onSubmit(payload);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? "Edit User" : "Create User"}
      description={
        isEditing
          ? "Update account profile, role assignment, or activation status."
          : "Provision a new TeamFlow account with a specific organizational role."
      }
    >
      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-4" noValidate>
        <FormField
          id="user-full-name"
          label="Full Name"
          required
          error={errors.full_name?.message}
        >
          <input
            id="user-full-name"
            type="text"
            autoFocus
            aria-invalid={Boolean(errors.full_name)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("full_name")}
          />
        </FormField>

        <FormField
          id="user-email"
          label="Email Address"
          required
          error={errors.email?.message}
        >
          <input
            id="user-email"
            type="email"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-invalid={Boolean(errors.email)}
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            {...register("email")}
          />
        </FormField>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField id="user-role" label="Role" required error={errors.role?.message}>
            <select
              id="user-role"
              aria-invalid={Boolean(errors.role)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              {...register("role")}
            >
              <option value="DEVELOPER">Developer</option>
              <option value="PROJECT_MANAGER">Project Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
          </FormField>

          <FormField
            id="user-password"
            label={isEditing ? "Reset Password (Optional)" : "Password"}
            required={!isEditing}
            hint="8+ chars, letters & numbers"
            error={errors.password?.message}
          >
            <input
              id="user-password"
              type="password"
              autoComplete="new-password"
              aria-invalid={Boolean(errors.password)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
              {...register("password")}
            />
          </FormField>
        </div>

        <div className="flex items-center gap-2.5 pt-1">
          <input
            id="user-active"
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            {...register("is_active")}
          />
          <label htmlFor="user-active" className="text-sm font-medium text-slate-700">
            Account is active and permitted to sign in
          </label>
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
            {isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Create User"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

