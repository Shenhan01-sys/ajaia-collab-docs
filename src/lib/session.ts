// Simulated auth: the visitor picks one of the seed users. The cookie holds
// the user id plus an HMAC signature so it cannot be edited by hand.
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SEED_USERS } from "./db";
import type { User } from "./types";

export const SESSION_COOKIE = "ajaia_session";
const SECRET = process.env.SESSION_SECRET ?? "dev-only-secret-change-me";

function sign(value: string): string {
  return createHmac("sha256", SECRET).update(value).digest("base64url");
}

export function encodeSession(userId: string): string {
  return `${userId}.${sign(userId)}`;
}

export function decodeSession(raw: string | undefined): string | null {
  if (!raw) return null;
  const i = raw.lastIndexOf(".");
  if (i <= 0) return null;
  const id = raw.slice(0, i);
  const a = Buffer.from(raw.slice(i + 1));
  const b = Buffer.from(sign(id));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return id;
}

/** Current user from the session cookie, or null. */
export async function getCurrentUser(): Promise<User | null> {
  const store = await cookies();
  const id = decodeSession(store.get(SESSION_COOKIE)?.value);
  return SEED_USERS.find((u) => u.id === id) ?? null;
}
