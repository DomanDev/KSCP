import { apiClient } from "./apiClient";

export type UserRole = "ADMIN" | "GUARDIAN" | "CAREGIVER";

type DevLoginResponse = {
  access_token: string;
  token_type: string;
  role: UserRole;
};

type MeResponse = {
  id: string;
  email: string;
  name: string | null;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
};

export async function devLogin(role: UserRole) {
  const result = await apiClient<DevLoginResponse>("/api/auth/dev-login", {
    method: "POST",
    body: JSON.stringify({ role }),
  });

  localStorage.setItem("access_token", result.access_token);
  localStorage.setItem("user_role", result.role);

  return result;
}

export async function getMe() {
  return apiClient<MeResponse>("/api/auth/me");
}

export function logout() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("user_role");
}