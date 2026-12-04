// HTTP helpers shared by API route handlers.
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "./session";
import type { ApiError, User } from "./types";

/** Error with an HTTP status. Route handlers map it to `{ error }`. */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export class NotFoundError extends HttpError {
  constructor(message = "Document not found") {
    super(404, message);
    this.name = "NotFoundError";
  }
}

export class ForbiddenError extends HttpError {
  constructor(message = "You do not have permission to do that") {
    super(403, message);
    this.name = "ForbiddenError";
  }
}

export class ConflictError extends HttpError {
  constructor(message = "The document changed since you loaded it") {
    super(409, message);
  }
}

export class BadRequestError extends HttpError {
  constructor(message = "Invalid request") {
    super(400, message);
    this.name = "BadRequestError";
  }
}

export function jsonError(status: number, message: string): NextResponse<ApiError> {
  return NextResponse.json({ error: message }, { status });
}

/** Returns the logged-in user or throws a 401 HttpError. */
export async function requireUser(): Promise<User> {
  const user = await getCurrentUser();
  if (!user) throw new HttpError(401, "Please sign in first");
  return user;
}

/** Parses the JSON body with a zod schema. Throws 400 with a readable message. */
export async function parseJson<S extends z.ZodType>(
  req: Request,
  schema: S,
): Promise<z.infer<S>> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new BadRequestError("Request body must be valid JSON");
  }
  const result = schema.safeParse(raw);
  if (!result.success) {
    const issue = result.error.issues[0];
    const path = issue.path.join(".");
    throw new BadRequestError(path ? `${path}: ${issue.message}` : issue.message);
  }
  return result.data;
}

/**
 * Wraps a route handler: HttpError becomes `{ error }` with its status,
 * anything unexpected becomes a generic 500 (details only in the server log).
 */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return jsonError(e.status, e.message);
    console.error("Unhandled API error:", e);
    return jsonError(500, "Something went wrong on our side. Please try again.");
  }
}
