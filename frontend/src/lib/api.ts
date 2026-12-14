/**
 * Small fetch wrapper for the NestJS API.
 * In development Vite proxies /api to the backend (see vite.config.ts), so requests are
 * same-origin and the httpOnly session cookie is sent automatically.
 */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly errorCode?: string,
    /** Validation errors from the server, e.g. ["username: Too small ..."]. */
    readonly details: string[] = [],
  ) {
    super(message);
  }
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export async function api<T>(path: string, method: Method = "GET", body?: unknown): Promise<T> {
  const init: RequestInit = { method, credentials: "same-origin" };
  if (body !== undefined) {
    init.headers = { "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, init);
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }

  if (res.status === 204) return undefined as T;
  const data: unknown = await res.json().catch(() => null);
  if (res.ok) return data as T;

  // Nest error bodies: { message: string | string[], errorCode?: string }
  const err = (data ?? {}) as { message?: string | string[]; errorCode?: string };
  const details = Array.isArray(err.message) ? err.message : [];
  const message =
    typeof err.message === "string"
      ? err.message
      : details.length
        ? "Please fix the highlighted fields."
        : res.status === 429
          ? "Too many attempts. Wait a minute and try again."
          : "Something went wrong. Please try again.";
  throw new ApiError(res.status, message, err.errorCode, details);
}

/** Turns ["email: Invalid email", ...] into { email: "Invalid email" } for showing next to fields. */
export function fieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) return {};
  const out: Record<string, string> = {};
  for (const line of error.details) {
    const i = line.indexOf(": ");
    if (i > 0) out[line.slice(0, i)] ??= line.slice(i + 2);
  }
  return out;
}
