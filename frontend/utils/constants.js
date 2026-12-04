export const ROLES = {
  ADMIN: "ADMIN",
  PROJECT_MANAGER: "PROJECT_MANAGER",
  DEVELOPER: "DEVELOPER",
};

export const ROLE_LABELS = {
  ADMIN: "Administrator",
  PROJECT_MANAGER: "Project Manager",
  DEVELOPER: "Developer",
};

export const ROLE_HOME_ROUTE = {
  ADMIN: "/admin",
  PROJECT_MANAGER: "/manager",
  DEVELOPER: "/developer",
};

export const PROJECT_STATUSES = [
  { value: "PLANNING", label: "Planning" },
  { value: "ACTIVE", label: "Active" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "COMPLETED", label: "Completed" },
];

export const TASK_STATUSES = [
  { value: "PENDING", label: "Pending" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "IN_REVIEW", label: "In Review" },
  { value: "COMPLETED", label: "Completed" },
];

export const TASK_PRIORITIES = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

export const ACTION_LABELS = {
  PROJECT_CREATED: "Project created",
  MEMBERS_ADDED: "Developers added to project",
  TASK_CREATED: "Task created",
  TASK_ASSIGNED: "Task assigned",
  TASK_REASSIGNED: "Task reassigned",
  TASK_UPDATED: "Task updated",
  PRIORITY_CHANGED: "Priority changed",
  DUE_DATE_CHANGED: "Due date updated",
  STATUS_CHANGED: "Status changed",
  SUBMITTED_FOR_REVIEW: "Submitted for review",
  REVIEW_APPROVED: "Review approved (Completed)",
  REVIEW_RETURNED: "Returned for revision",
  COMMENT_ADDED: "Comment added",
};

export function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

