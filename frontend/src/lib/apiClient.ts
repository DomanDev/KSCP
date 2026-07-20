const API_BASE_URL = "";

export async function apiClient<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem(
          "access_token"
        )
      : null;

  const headers = new Headers(
    options.headers
  );

  if (
    options.body &&
    !headers.has("Content-Type")
  ) {
    headers.set(
      "Content-Type",
      "application/json"
    );
  }

  if (token) {
    headers.set(
      "Authorization",
      `Bearer ${token}`
    );
  }

  const response = await fetch(
    `${API_BASE_URL}${path}`,
    {
      ...options,
      headers,
    }
  );

  const responseText =
    await response.text();

  if (!response.ok) {
    throw new Error(
      responseText ||
        "API 요청에 실패했습니다."
    );
  }

  if (
    response.status === 204 ||
    !responseText
  ) {
    return undefined as T;
  }

  return JSON.parse(
    responseText
  ) as T;
}