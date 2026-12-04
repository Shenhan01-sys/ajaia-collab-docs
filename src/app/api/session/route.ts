import { NextResponse } from "next/server";
import { z } from "zod";
import { SEED_USERS } from "@/lib/db";
import { BadRequestError, handle, parseJson } from "@/lib/http";
import { SESSION_COOKIE, encodeSession } from "@/lib/session";

export const dynamic = "force-dynamic";

const loginSchema = z.object({ userId: z.string().min(1, "userId is required") });

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/** Simulated sign-in: pick one of the seeded users. */
export function POST(req: Request) {
  return handle(async () => {
    const { userId } = await parseJson(req, loginSchema);
    const user = SEED_USERS.find((u) => u.id === userId);
    if (!user) throw new BadRequestError("Unknown user");
    const res = NextResponse.json(user);
    res.cookies.set(SESSION_COOKIE, encodeSession(user.id), cookieBase);
    return res;
  });
}

export function DELETE() {
  const res = new NextResponse(null, { status: 204 });
  res.cookies.set(SESSION_COOKIE, "", { ...cookieBase, maxAge: 0 });
  return res;
}
