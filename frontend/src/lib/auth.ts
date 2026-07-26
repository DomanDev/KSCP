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

export type MeResponse = {
  id: string;
  email: string;
  name: string | null;
  phone: string | null;
  birth_date: string | null;
  gender: string | null;
  address: string | null;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
};

export type PublicRegistrationRole = "GUARDIAN" | "CAREGIVER";

export type RegisterPayload = {
  email: string;
  name?: string;
  password: string;
  role: PublicRegistrationRole;
};

export type UpdateMePayload = {
  name?: string;
  phone?: string | null;
  birth_date?: string | null;
  gender?: string | null;
  address?: string | null;
};

export type ChangePasswordPayload = {
  current_password: string;
  new_password: string;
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

export async function register(payload: RegisterPayload) {
  return apiClient<MeResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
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

export async function updateMe(
  payload: UpdateMePayload
) {
  return apiClient<MeResponse>(
    "/api/auth/me",
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export async function changeMyPassword(
  payload: ChangePasswordPayload
) {
  return apiClient<void>(
    "/api/auth/me/password",
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

export function logout() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("user_role");
}
