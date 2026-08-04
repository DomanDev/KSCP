import { NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BACKEND_URL = (
  process.env.API_PROXY_TARGET ??
  "http://127.0.0.1:8000"
).replace(/\/$/, "");

async function proxyRequest(
  request: NextRequest
): Promise<Response> {
  const targetUrl = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    BACKEND_URL
  );

  const headers = new Headers(
    request.headers
  );

  /*
   * 프론트 주소와 Cloudflare의 전달 헤더가 백엔드에 넘어가면
   * FastAPI가 https://127.0.0.1:8000 형태의 redirect URL을
   * 생성할 수 있으므로 제거한다.
   */
  const headersToRemove = [
    "host",
    "connection",
    "content-length",
    "expect",
    "accept-encoding",
    "forwarded",
    "x-forwarded-host",
    "x-forwarded-port",
    "x-forwarded-proto",
  ];

  for (
    const headerName of headersToRemove
  ) {
    headers.delete(headerName);
  }

  const body =
    request.method === "GET" ||
    request.method === "HEAD"
      ? undefined
      : await request.arrayBuffer();

  try {
    const upstreamResponse =
      await fetch(targetUrl, {
        method: request.method,
        headers,
        body,
        cache: "no-store",
        redirect: "follow",
      });

    const responseHeaders =
      new Headers(
        upstreamResponse.headers
      );

    /*
     * Node fetch가 압축을 해제한 경우 원래 길이·압축 헤더를
     * 그대로 전달하면 응답이 깨질 수 있으므로 제거한다.
     */
    responseHeaders.delete(
      "content-encoding"
    );
    responseHeaders.delete(
      "content-length"
    );
    responseHeaders.delete(
      "transfer-encoding"
    );
    responseHeaders.delete(
      "connection"
    );

    return new Response(
      upstreamResponse.body,
      {
        status:
          upstreamResponse.status,
        statusText:
          upstreamResponse.statusText,
        headers: responseHeaders,
      }
    );
  } catch (error) {
    console.error(
      "[API proxy failed]",
      {
        method: request.method,
        path:
          request.nextUrl.pathname,
        target:
          targetUrl.toString(),
        error,
      }
    );

    return Response.json(
      {
        detail:
          "백엔드 API 서버에 연결할 수 없습니다.",
      },
      {
        status: 502,
      }
    );
  }
}

export {
  proxyRequest as GET,
  proxyRequest as POST,
  proxyRequest as PUT,
  proxyRequest as PATCH,
  proxyRequest as DELETE,
  proxyRequest as OPTIONS,
  proxyRequest as HEAD,
};
