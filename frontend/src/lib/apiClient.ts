const API_BASE_URL = (
  process.env
    .NEXT_PUBLIC_API_BASE_URL ??
  ""
).replace(/\/$/, "");

export async function apiClient<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token =
    typeof window !== "undefined"
      ? localStorage.getItem("access_token")
      : null;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const responseText = await response.text();

  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("access_token");
      localStorage.removeItem("user_role");
    }

    throw new Error(responseText || "API 요청에 실패했습니다.");
  }

  if (response.status === 204 || !responseText) {
    return undefined as T;
  }

  return JSON.parse(responseText) as T;
}
