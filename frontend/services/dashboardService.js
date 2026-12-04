import { apiRequest } from "./apiClient";

export const dashboardService = {
  summary() {
    return apiRequest("/dashboard/summary");
  },
  charts() {
    return apiRequest("/dashboard/charts");
  },
  workload() {
    return apiRequest("/dashboard/workload");
  },
};

export const reviewService = {
  list(params = {}) {
    return apiRequest("/reviews", { params });
  },
  submitDecision(taskId, payload) {
    return apiRequest(`/tasks/${taskId}/review`, {
      method: "POST",
      body: payload,
    });
  },
};

