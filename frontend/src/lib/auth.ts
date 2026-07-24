import { apiClient } from "./apiClient";

export type UserRole = "ADMIN" | "GUARDIAN" | "CAREGIVER";

type LoginResponse = {
  access_token: string;
  token_type: string;
};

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

export async function login(email: string, password: string) {
  const result = await apiClient<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });

  localStorage.setItem("access_token", result.access_token);

  try {
    const user = await getMe();
    localStorage.setItem("user_role", user.role);
    return user;
  } catch (error) {
    logout();
    throw error;
  }
}

export function getRoleHome(role: UserRole) {
  if (role === "ADMIN") return "/dashboard";
  if (role === "CAREGIVER") return "/caregiver";
  if (role === "GUARDIAN") return "/guardian";
  throw new Error("Unsupported user role.");
}

export async function getMe() {
  return apiClient<MeResponse>("/api/auth/me");
}

export function logout() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("user_role");
}
