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

type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Builds `?a=1&b=x&b=y` from an object. Empty values are dropped; arrays repeat the key. */
export function toQuery(params: Record<string, QueryValue>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === null || value === undefined || value === "") continue;
    if (Array.isArray(value)) value.forEach((v) => search.append(key, String(v)));
    else search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: init.method ?? "GET",
      credentials: "include",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
    });
  } catch (e) {
    if (isAbort(e)) throw e;
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => undefined);
  if (res.status === 401 && !path.startsWith("/auth/") && typeof window !== "undefined") {
    // Session expired: full page load so the proxy sees the missing cookie, then come back here.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  }
  if (!res.ok) throw new ApiError(messageFrom(data?.detail, res.status), res.status);
  return data as T;
}
