import { apiRequest } from "./apiClient";

export const authService = {
  login(payload) {
    return apiRequest("/auth/login", { method: "POST", body: payload });
  },
  register(payload) {
    return apiRequest("/auth/register", { method: "POST", body: payload });
  },
  logout() {
    return apiRequest("/auth/logout", { method: "POST" });
  },
  me() {
    return apiRequest("/auth/me");
  },
  updateProfile(payload) {
    return apiRequest("/auth/me", { method: "PATCH", body: payload });
  },
};

