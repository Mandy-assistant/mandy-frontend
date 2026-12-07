/**
 * Tiny fetch wrapper for the Mandy API. The browser calls /api/v1 on the frontend's own origin and
 * next.config.ts forwards it to FastAPI, so the httpOnly `access_token` cookie stays first-party.
 */
const BASE = "/api/v1";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type FastApiDetail = string | { msg: string }[] | undefined;

const messageFrom = (detail: FastApiDetail, status: number) => {
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && detail[0]?.msg) return detail[0].msg;
  if (status >= 500) return "The server had a problem. Please try again.";
  return "Something went wrong. Please try again.";
};

export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init.method ?? "GET",
      credentials: "include",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  }

  const data = await res.json().catch(() => undefined);
  if (!res.ok) throw new ApiError(messageFrom(data?.detail, res.status), res.status);
  return data as T;
}
