"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Layers, ShieldCheck, BarChart3 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { ROLE_HOME_ROUTE } from "@/utils/constants";
import { Loading } from "@/components/Loading";

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace(ROLE_HOME_ROUTE[user.role] || "/dashboard");
    }
  }, [loading, user, router]);

  if (loading || user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loading fullPage label="Loading TeamFlow..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900">
              TeamFlow
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto max-w-6xl px-4 sm:px-6 py-16 flex flex-col justify-center">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200">
            Project and Team Operations Platform
          </span>
          <h1 className="mt-4 text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900">
            Coordinate projects, tasks, reviews, and workload in one place.
          </h1>
          <p className="mt-4 text-lg text-slate-600 leading-relaxed">
            TeamFlow gives Administrators, Project Managers, and Developers dedicated
            role-based workspaces backed by PostgreSQL analytics, Project Pulse health
            scoring, and structured review workflows.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
            >
              Sign in to Workspace
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Register as Developer
            </Link>
          </div>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <ShieldCheck className="h-6 w-6 text-indigo-600" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900">
              Strict Role-Based Security
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              HTTP-only JWT authentication with FastAPI ownership and project membership
              enforcement across every endpoint.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900">
              Smart Review Inbox
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Developers submit completed tasks for review; Project Managers approve or
              return work with feedback and full audit history.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <BarChart3 className="h-6 w-6 text-sky-600" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900">
              Project Pulse &amp; Workload
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Live database-calculated health indicators and developer workload balance
              insights prevent delivery bottlenecks.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

