import { apiRequest } from "./apiClient";

export const userService = {
  list(params = {}) {
    return apiRequest("/users", { params });
  },
  get(id) {
    return apiRequest(`/users/${id}`);
  },
  create(payload) {
    return apiRequest("/users", { method: "POST", body: payload });
  },
  update(id, payload) {
    return apiRequest(`/users/${id}`, { method: "PATCH", body: payload });
  },
  remove(id) {
    return apiRequest(`/users/${id}`, { method: "DELETE" });
  },
};

