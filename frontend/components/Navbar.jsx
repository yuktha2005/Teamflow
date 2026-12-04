"use client";

import Link from "next/link";
import { LogOut, Menu, User } from "lucide-react";
import { RoleBadge } from "./StatusBadge";

export function Navbar({ user, onOpenMobileMenu, onLogout, pageTitle = null }) {
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/95 px-4 sm:px-6 backdrop-blur-xs">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
        >
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>
        {pageTitle ? (
          <p className="truncate text-sm font-semibold text-slate-500 hidden sm:block">
            {pageTitle}
          </p>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        {user ? <RoleBadge role={user.role} /> : null}
        <Link
          href="/profile"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
        >
          <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
          <span className="hidden sm:inline max-w-[140px] truncate">
            {user?.full_name || "Profile"}
          </span>
        </Link>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Sign out</span>
        </button>
      </div>
    </header>
  );
}

