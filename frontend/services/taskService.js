import { apiRequest } from "./apiClient";

export const taskService = {
  list(params = {}) {
    return apiRequest("/tasks", { params });
  },
  get(id) {
    return apiRequest(`/tasks/${id}`);
  },
  create(payload) {
    return apiRequest("/tasks", { method: "POST", body: payload });
  },
  update(id, payload) {
    return apiRequest(`/tasks/${id}`, { method: "PATCH", body: payload });
  },
  remove(id) {
    return apiRequest(`/tasks/${id}`, { method: "DELETE" });
  },
  updateStatus(id, payload) {
    return apiRequest(`/tasks/${id}/status`, { method: "PATCH", body: payload });
  },
  listComments(id) {
    return apiRequest(`/tasks/${id}/comments`);
  },
  addComment(id, message) {
    return apiRequest(`/tasks/${id}/comments`, {
      method: "POST",
      body: { message },
    });
  },
  listActivity(id) {
    return apiRequest(`/tasks/${id}/activity`);
  },
};

