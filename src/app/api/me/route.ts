import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => NextResponse.json(await requireUser()));
}
