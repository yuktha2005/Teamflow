"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Calendar,
  Plus,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Loading } from "@/components/Loading";
import { ErrorMessage } from "@/components/ErrorMessage";
import { EmptyState } from "@/components/EmptyState";
import {
  HealthBadge,
  ProjectStatusBadge,
  StatusBadge,
} from "@/components/StatusBadge";
import { PriorityBadge } from "@/components/PriorityBadge";
import { ActivityTimeline } from "@/components/ActivityTimeline";
import { TaskFormModal } from "@/components/TaskFormModal";
import { Modal } from "@/components/Modal";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { projectService } from "@/services/projectService";
import { taskService } from "@/services/taskService";
import { userService } from "@/services/userService";
import { ROLES, formatDate } from "@/utils/constants";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();

  const isAdmin = user?.role === ROLES.ADMIN;
  const canManage =
    user?.role === ROLES.ADMIN || user?.role === ROLES.PROJECT_MANAGER;

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [activity, setActivity] = useState([]);
  const [allDevelopers, setAllDevelopers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [selectedNewDevIds, setSelectedNewDevIds] = useState([]);
  const [savingMembers, setSavingMembers] = useState(false);

  const loadProjectData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [projRes, tasksRes, actRes] = await Promise.all([
        projectService.get(id),
        taskService.list({ project_id: id, page: 1, page_size: 50 }),
        projectService.getActivity(id),
      ]);
      setProject(projRes);
      setTasks(tasksRes.items || []);
      setActivity(actRes || []);
    } catch (err) {
      setError(err.message || "Failed to load project details.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadProjectData();
    });
    return () => {
      active = false;
    };
  }, [loadProjectData]);

  useEffect(() => {
    if (isAdmin) {
      userService
        .list({ role: "DEVELOPER", is_active: true, page_size: 100 })
        .then((res) => setAllDevelopers(res.items || []))
        .catch(() => {});
    }
  }, [isAdmin]);

  const handleCreateTask = async (payload) => {
    try {
      await taskService.create(payload);
      toast.success("Task created in project.");
      setTaskModalOpen(false);
      loadProjectData();
    } catch (err) {
      toast.error(err.message || "Failed to create task.");
      throw err;
    }
  };

  const handleAddMembers = async (e) => {
    e.preventDefault();
    if (selectedNewDevIds.length === 0) return;
    setSavingMembers(true);
    try {
      await projectService.addMembers(id, selectedNewDevIds);
      toast.success("Developers added to project.");
      setMemberModalOpen(false);
      setSelectedNewDevIds([]);
      loadProjectData();
    } catch (err) {
      toast.error(err.message || "Failed to add developers.");
    } finally {
      setSavingMembers(false);
    }
  };

  const handleRemoveMember = async (devId, devName) => {
    try {
      await projectService.removeMember(id, devId);
      toast.success(`Removed ${devName} from project.`);
      loadProjectData();
    } catch (err) {
      toast.error(err.message || "Could not remove developer.");
    }
  };

  const existingMemberIds = new Set((project?.members || []).map((m) => m.id));
  const availableDevsToAdd = allDevelopers.filter(
    (d) => !existingMemberIds.has(d.id)
  );

  return (
    <AppShell sectionLabel="Project Workspace">
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Link
            href={
              user?.role === ROLES.ADMIN
                ? "/admin/projects"
                : user?.role === ROLES.PROJECT_MANAGER
                ? "/manager/projects"
                : "/projects"
            }
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Projects
          </Link>

          {canManage && project ? (
            <button
              type="button"
              onClick={() => setTaskModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Task
            </button>
          ) : null}
        </div>

        <ErrorMessage message={error} onRetry={loadProjectData} />

        {loading ? (
          <Loading label="Loading project workspace..." />
        ) : project ? (
          <>
            <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <ProjectStatusBadge status={project.status} />
                    {project.pulse ? (
                      <HealthBadge label={project.pulse.health_label} />
                    ) : null}
                  </div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    {project.name}
                  </h1>
                  <p className="max-w-3xl text-sm text-slate-600">
                    {project.description || "No project description provided."}
                  </p>
                </div>

                <div className="flex flex-col gap-1.5 rounded-xl bg-slate-50 p-4 text-xs text-slate-600 shrink-0 min-w-[220px]">
                  <p>
                    Project Manager:{" "}
                    <strong className="text-slate-900">
                      {project.manager?.full_name || "Unassigned"}
                    </strong>
                  </p>
                  <p className="inline-flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {formatDate(project.start_date)} – {formatDate(project.end_date)}
                  </p>
                  <p className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {project.members?.length || 0} assigned developers
                  </p>
                </div>
              </div>

              {project.pulse ? (
                <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 border-t border-slate-100 pt-5">
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Completion
                    </p>
                    <p className="mt-0.5 text-lg font-extrabold text-indigo-600">
                      {project.pulse.completion_percentage}%
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Pending
                    </p>
                    <p className="mt-0.5 text-lg font-bold text-slate-900">
                      {project.pulse.pending_tasks}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Completed
                    </p>
                    <p className="mt-0.5 text-lg font-bold text-emerald-700">
                      {project.pulse.completed_tasks}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Overdue
                    </p>
                    <p className="mt-0.5 text-lg font-bold text-rose-600">
                      {project.pulse.overdue_tasks}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Due Soon (3d)
                    </p>
                    <p className="mt-0.5 text-lg font-bold text-amber-700">
                      {project.pulse.upcoming_deadlines}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-[11px] font-semibold uppercase text-slate-500">
                      Critical Open
                    </p>
                    <p className="mt-0.5 text-lg font-bold text-rose-700">
                      {project.pulse.critical_tasks}
                    </p>
                  </div>
                </div>
              ) : null}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 space-y-6">
                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">
                      Project Tasks ({tasks.length})
                    </h2>
                  </div>
                  {tasks.length === 0 ? (
                    <EmptyState
                      title="No tasks in this project"
                      description="Tasks created for this project will appear here."
                    />
                  ) : (
                    <div className="space-y-3">
                      {tasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <Link
                              href={`/tasks/${t.id}`}
                              className="text-sm font-semibold text-slate-900 hover:text-indigo-600"
                            >
                              {t.title}
                            </Link>
                            <p className="text-xs text-slate-500 mt-0.5">
                              Assigned to {t.assignee?.full_name || "Unassigned"} · Due{" "}
                              {formatDate(t.due_date)}
                              {t.is_overdue ? (
                                <span className="ml-1.5 font-semibold text-rose-600">
                                  (Overdue)
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <PriorityBadge priority={t.priority} />
                            <StatusBadge status={t.status} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
                  <div className="mb-4 flex items-center gap-2">
                    <Activity className="h-4 w-4 text-indigo-600" aria-hidden="true" />
                    <h2 className="text-base font-bold text-slate-900">
                      Project Activity History
                    </h2>
                  </div>
                  <ActivityTimeline items={activity} />
                </section>
              </div>

              <aside className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs h-fit space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-slate-900">
                    Team Roster ({project.members?.length || 0})
                  </h2>
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => setMemberModalOpen(true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-indigo-600 hover:bg-indigo-50"
                    >
                      <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                      Add
                    </button>
                  ) : null}
                </div>

                {!project.members?.length ? (
                  <p className="text-sm text-slate-500">
                    No developers assigned to this project yet.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {project.members.map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {member.full_name}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {member.email}
                          </p>
                        </div>
                        {canManage ? (
                          <button
                            type="button"
                            aria-label={`Remove ${member.full_name} from project`}
                            onClick={() =>
                              handleRemoveMember(member.id, member.full_name)
                            }
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            </div>
          </>
        ) : null}

        {canManage && project ? (
          <TaskFormModal
            isOpen={taskModalOpen}
            onClose={() => setTaskModalOpen(false)}
            onSubmit={handleCreateTask}
            projects={[project]}
            lockedProjectId={project.id}
          />
        ) : null}

        <Modal
          isOpen={memberModalOpen}
          onClose={() => setMemberModalOpen(false)}
          title="Add Developers to Project"
          description="Select active developers to grant project membership."
        >
          <form onSubmit={handleAddMembers} className="space-y-4">
            {availableDevsToAdd.length === 0 ? (
              <p className="text-sm text-slate-500">
                All active developers are already members of this project.
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {availableDevsToAdd.map((dev) => {
                  const checked = selectedNewDevIds.includes(dev.id);
                  return (
                    <label
                      key={dev.id}
                      htmlFor={`add-dev-${dev.id}`}
                      className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                    >
                      <input
                        id={`add-dev-${dev.id}`}
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setSelectedNewDevIds((prev) =>
                            prev.includes(dev.id)
                              ? prev.filter((x) => x !== dev.id)
                              : [...prev, dev.id]
                          )
                        }
                        className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                      />
                      <div>
                        <p className="font-semibold text-slate-900">{dev.full_name}</p>
                        <p className="text-xs text-slate-500">{dev.email}</p>
                      </div>
                    </label>
                  );
                })}
              </div>
            )}
            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMemberModalOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingMembers || selectedNewDevIds.length === 0}
                className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {savingMembers ? "Adding..." : "Add Selected"}
              </button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}
