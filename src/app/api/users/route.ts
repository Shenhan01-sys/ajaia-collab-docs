import { NextResponse } from "next/server";
import { SEED_USERS } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Public: the seeded demo users, so the sign-in screen can list them. */
export async function GET() {
  return NextResponse.json(SEED_USERS);
}
