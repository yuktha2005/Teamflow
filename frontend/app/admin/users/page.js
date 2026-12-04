"use client";

import { useCallback, useEffect, useState } from "react";
import { Edit3, Plus, Power, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SearchBar } from "@/components/SearchBar";
import { FilterPanel } from "@/components/FilterPanel";
import { DataTable } from "@/components/DataTable";
import { Pagination } from "@/components/Pagination";
import { RoleBadge } from "@/components/StatusBadge";
import { ErrorMessage } from "@/components/ErrorMessage";
import { UserFormModal } from "@/components/UserFormModal";
import { ConfirmationDialog } from "@/components/ConfirmationDialog";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useDebounce } from "@/hooks/useDebounce";
import { userService } from "@/services/userService";
import { ROLES, formatDate } from "@/utils/constants";

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [usersData, setUsersData] = useState({
    items: [],
    total: 0,
    page: 1,
    page_size: 12,
    total_pages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);
  const [roleFilter, setRoleFilter] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [deletingUser, setDeletingUser] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        search: debouncedSearch,
        role: roleFilter,
        page,
        page_size: 12,
      };
      if (activeFilter !== "") {
        params.is_active = activeFilter;
      }
      const data = await userService.list(params);
      setUsersData(data);
    } catch (err) {
      setError(err.message || "Failed to load users.");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, activeFilter, page]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadUsers();
    });
    return () => {
      active = false;
    };
  }, [loadUsers]);

  const handleSaveUser = async (payload) => {
    try {
      if (editingUser) {
        await userService.update(editingUser.id, payload);
        toast.success("User updated successfully.");
      } else {
        await userService.create(payload);
        toast.success("User created successfully.");
      }
      setFormOpen(false);
      setEditingUser(null);
      loadUsers();
    } catch (err) {
      toast.error(err.message || "Failed to save user.");
      throw err;
    }
  };

  const handleToggleActive = async (targetUser) => {
    try {
      await userService.update(targetUser.id, {
        is_active: !targetUser.is_active,
      });
      toast.success(
        `${targetUser.full_name} is now ${!targetUser.is_active ? "active" : "deactivated"}.`
      );
      loadUsers();
    } catch (err) {
      toast.error(err.message || "Failed to update account status.");
    }
  };

  const handleDeleteUser = async () => {
    if (!deletingUser) return;
    setDeleteLoading(true);
    try {
      await userService.remove(deletingUser.id);
      toast.success("User removed.");
      setDeletingUser(null);
      loadUsers();
    } catch (err) {
      toast.error(err.message || "Failed to delete user.");
    } finally {
      setDeleteLoading(false);
    }
  };

  const hasFilters = Boolean(search || roleFilter || activeFilter !== "");

  const columns = [
    {
      key: "full_name",
      header: "User",
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.full_name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => <RoleBadge role={row.role} />,
    },
    {
      key: "is_active",
      header: "Status",
      render: (row) => (
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
            row.is_active
              ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
              : "bg-slate-100 text-slate-600 ring-slate-200"
          }`}
        >
          {row.is_active ? "Active" : "Deactivated"}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Joined",
      render: (row) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {formatDate(row.created_at)}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (row) => {
        const isSelf = currentUser?.id === row.id;
        return (
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <button
              type="button"
              onClick={() => {
                setEditingUser(row);
                setFormOpen(true);
              }}
              aria-label={`Edit ${row.full_name}`}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              disabled={isSelf}
              onClick={() => handleToggleActive(row)}
              title={isSelf ? "Cannot deactivate your own account" : undefined}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <Power className="h-3.5 w-3.5" aria-hidden="true" />
              {row.is_active ? "Deactivate" : "Activate"}
            </button>
            <button
              type="button"
              disabled={isSelf}
              aria-label={`Delete ${row.full_name}`}
              onClick={() => setDeletingUser(row)}
              className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <AppShell allowedRoles={[ROLES.ADMIN]} sectionLabel="User Administration">
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              User Management
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Provision Admins, Project Managers, and Developers; manage roles and access.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingUser(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            New User
          </button>
        </div>

        <FilterPanel
          hasActiveFilters={hasFilters}
          onReset={() => {
            setSearch("");
            setRoleFilter("");
            setActiveFilter("");
            setPage(1);
          }}
        >
          <SearchBar
            id="user-search"
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by name or email..."
            label="Search users"
          />

          <select
            id="user-filter-role"
            name="role"
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
          >
            <option value="">All Roles</option>
            <option value="ADMIN">Admin</option>
            <option value="PROJECT_MANAGER">Project Manager</option>
            <option value="DEVELOPER">Developer</option>
          </select>

          <select
            id="user-filter-active"
            name="is_active"
            aria-label="Filter by account status"
            value={activeFilter}
            onChange={(e) => {
              setActiveFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700"
          >
            <option value="">All Statuses</option>
            <option value="true">Active</option>
            <option value="false">Deactivated</option>
          </select>
        </FilterPanel>

        <ErrorMessage message={error} onRetry={loadUsers} />

        <DataTable
          caption="TeamFlow users directory"
          columns={columns}
          rows={usersData.items}
          loading={loading}
          emptyTitle="No users found"
          emptyDescription="No accounts match the selected filters."
        />

        <Pagination
          page={usersData.page}
          totalPages={usersData.total_pages}
          total={usersData.total}
          pageSize={usersData.page_size}
          onPageChange={setPage}
        />

        <UserFormModal
          isOpen={formOpen}
          onClose={() => {
            setFormOpen(false);
            setEditingUser(null);
          }}
          onSubmit={handleSaveUser}
          initialUser={editingUser}
        />

        <ConfirmationDialog
          isOpen={Boolean(deletingUser)}
          onClose={() => setDeletingUser(null)}
          onConfirm={handleDeleteUser}
          loading={deleteLoading}
          title="Delete User Account"
          message={`Are you sure you want to delete "${deletingUser?.full_name}" (${deletingUser?.email})?`}
          confirmLabel="Delete User"
        />
      </div>
    </AppShell>
  );
}
