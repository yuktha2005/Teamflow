"use client";

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { UserCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { FormField } from "@/components/FormField";
import { RoleBadge } from "@/components/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { formatDate } from "@/utils/constants";

const profileSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name must be at least 2 characters."),
    current_password: z.string().optional(),
    new_password: z
      .string()
      .optional()
      .refine(
        (val) => !val || (val.length >= 8 && /[A-Za-z]/.test(val) && /\d/.test(val)),
        "New password must be 8+ characters with at least one letter and one number."
      ),
  })
  .refine((data) => !data.new_password || Boolean(data.current_password), {
    message: "Enter your current password to set a new password.",
    path: ["current_password"],
  });

export default function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: "",
      current_password: "",
      new_password: "",
    },
  });

  useEffect(() => {
    if (user) {
      reset({
        full_name: user.full_name,
        current_password: "",
        new_password: "",
      });
    }
  }, [user, reset]);

  const onSubmit = async (values) => {
    try {
      const payload = { full_name: values.full_name };
      if (values.new_password) {
        payload.current_password = values.current_password;
        payload.new_password = values.new_password;
      }
      await updateProfile(payload);
      toast.success("Profile updated successfully.");
      reset({
        full_name: values.full_name,
        current_password: "",
        new_password: "",
      });
    } catch (err) {
      toast.error(err.message || "Failed to update profile.");
    }
  };

  return (
    <AppShell sectionLabel="Account Profile">
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            My Profile
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your display name and account password.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
                <UserCircle className="h-7 w-7" aria-hidden="true" />
              </div>
              <div>
                <p className="text-base font-bold text-slate-900">{user?.full_name}</p>
                <p className="text-sm text-slate-500">{user?.email}</p>
              </div>
            </div>
            <div className="text-right">
              {user ? <RoleBadge role={user.role} /> : null}
              <p className="mt-1 text-xs text-slate-500">
                Member since {formatDate(user?.created_at)}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
            <FormField
              id="profile-name"
              label="Full Name"
              required
              error={errors.full_name?.message}
            >
              <input
                id="profile-name"
                type="text"
                autoComplete="name"
                aria-invalid={Boolean(errors.full_name)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                {...register("full_name")}
              />
            </FormField>

            <div className="border-t border-slate-100 pt-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">
                Change Password (Optional)
              </h2>

              <FormField
                id="profile-current-pw"
                label="Current Password"
                error={errors.current_password?.message}
              >
                <input
                  id="profile-current-pw"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.current_password)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  {...register("current_password")}
                />
              </FormField>

              <FormField
                id="profile-new-pw"
                label="New Password"
                hint="At least 8 characters including letters and numbers."
                error={errors.new_password?.message}
              >
                <input
                  id="profile-new-pw"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.new_password)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
                  {...register("new_password")}
                />
              </FormField>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {isSubmitting ? "Saving changes..." : "Save Profile"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </AppShell>
  );
}

