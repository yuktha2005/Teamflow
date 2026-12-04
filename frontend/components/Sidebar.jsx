"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  CheckSquare,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  Layers,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { ROLES } from "@/utils/constants";

function getNavItems(role) {
  if (role === ROLES.ADMIN) {
    return [
      { href: "/admin", label: "Admin Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/admin/users", label: "User Management", icon: Users },
      { href: "/admin/projects", label: "Projects", icon: FolderKanban },
      { href: "/admin/tasks", label: "All Tasks", icon: CheckSquare },
      { href: "/manager/workload", label: "Team Workload", icon: BarChart3 },
      { href: "/profile", label: "My Profile", icon: UserCircle },
    ];
  }
  if (role === ROLES.PROJECT_MANAGER) {
    return [
      { href: "/manager", label: "Manager Dashboard", icon: LayoutDashboard, exact: true },
      { href: "/manager/projects", label: "Assigned Projects", icon: FolderKanban },
      { href: "/manager/tasks", label: "Task Management", icon: CheckSquare },
      { href: "/manager/reviews", label: "Review Inbox", icon: Inbox },
      { href: "/manager/workload", label: "Team Workload", icon: BarChart3 },
      { href: "/profile", label: "My Profile", icon: UserCircle },
    ];
  }
  return [
    { href: "/developer", label: "My Dashboard", icon: LayoutDashboard, exact: true },
    { href: "/developer/tasks", label: "My Tasks", icon: CheckSquare },
    { href: "/projects", label: "My Projects", icon: FolderKanban },
    { href: "/profile", label: "My Profile", icon: UserCircle },
  ];
}

export function Sidebar({ user, mobileOpen, onCloseMobile }) {
  const pathname = usePathname();
  const navItems = getNavItems(user?.role);

  const navContent = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200/80">
      <div className="flex h-16 items-center justify-between px-5 border-b border-slate-100">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-slate-900">
              TeamFlow
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Operations Suite
            </span>
          </div>
        </Link>
        {onCloseMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>

      <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? pathname === item.href
              : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={onCloseMobile}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                    active
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? "text-indigo-600" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-slate-100 p-4">
        <div className="rounded-xl bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-800 truncate">
            {user?.full_name}
          </p>
          <p className="text-xs text-slate-500 truncate">{user?.email}</p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">{navContent}</aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw]">{navContent}</aside>
        </div>
      ) : null}
    </>
  );
}

