import { apiRequest } from "./apiClient";

export const projectService = {
  list(params = {}) {
    return apiRequest("/projects", { params });
  },
  get(id) {
    return apiRequest(`/projects/${id}`);
  },
  create(payload) {
    return apiRequest("/projects", { method: "POST", body: payload });
  },
  update(id, payload) {
    return apiRequest(`/projects/${id}`, { method: "PATCH", body: payload });
  },
  remove(id) {
    return apiRequest(`/projects/${id}`, { method: "DELETE" });
  },
  addMembers(id, developerIds) {
    return apiRequest(`/projects/${id}/members`, {
      method: "POST",
      body: { developer_ids: developerIds },
    });
  },
  removeMember(id, userId) {
    return apiRequest(`/projects/${id}/members/${userId}`, {
      method: "DELETE",
    });
  },
  getActivity(id) {
    return apiRequest(`/projects/${id}/activity`);
  },
};

