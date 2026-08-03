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

  const requestUrl =
  `${API_BASE_URL}${path}`;
  const response = await fetch(
    requestUrl,
    {
      ...options,
      headers,
    }
  );

  if (
    typeof window !== "undefined"
  ) {
    console.log(
      "[API REQUEST]",
      {
        page: window.location.href,
        requestUrl,
        hasToken: Boolean(token),
      }
    );
  }

  const responseText =
    await response.text();

  let responseData: unknown = null;

  if (responseText) {
    try {
      responseData =
        JSON.parse(responseText);
    } catch {
      responseData = responseText;
    }
  }

  if (!response.ok) {
    const detail =
      typeof responseData === "object" &&
      responseData !== null &&
      "detail" in responseData &&
      typeof responseData.detail ===
        "string"
        ? responseData.detail
        : responseText ||
          "API 요청에 실패했습니다.";

    throw new ApiError(
      response.status,
      detail,
      responseData
    );
  }

  if (
    response.status === 204 ||
    !responseText
  ) {
    return undefined as T;
  }

  return responseData as T;
}

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(
    status: number,
    message: string,
    data: unknown
  ) {
    super(message);

    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}