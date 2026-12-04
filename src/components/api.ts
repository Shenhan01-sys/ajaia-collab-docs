// Small fetch wrapper for the JSON API. Every failure becomes an
// ApiRequestError whose message is safe to show to the user.
import type { ApiError } from "@/lib/types";

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number, // 0 = the request never reached the server
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export async function api<T = void>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<T> {
  const { json, ...rest } = init;
  if (json !== undefined) {
    rest.body = JSON.stringify(json);
    rest.headers = { "Content-Type": "application/json" };
  }

  let res: Response;
  try {
    res = await fetch(path, { cache: "no-store", ...rest });
  } catch {
    throw new ApiRequestError(0, "Can't reach the server. Check your connection.");
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as ApiError | null;
    throw new ApiRequestError(
      res.status,
      body?.error ?? `Request failed (HTTP ${res.status})`,
    );
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const errorMessage = (e: unknown): string =>
  e instanceof Error ? e.message : "Something went wrong";
