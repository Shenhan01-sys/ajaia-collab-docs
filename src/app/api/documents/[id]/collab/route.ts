import { NextResponse } from "next/server";
import { collabBodySchema, syncCollab } from "@/lib/collab";
import { handle, parseJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Push the caller's Yjs updates and cursor, get everything new back. */
export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const body = await parseJson(req, collabBodySchema);
    return NextResponse.json(await syncCollab(user, id, body));
  });
}

/** Read-only poll (same as a POST without updates). */
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const since = Number(new URL(req.url).searchParams.get("since") ?? "0");
    const parsed = collabBodySchema.parse({ since: Number.isInteger(since) && since >= 0 ? since : 0 });
    return NextResponse.json(await syncCollab(user, id, parsed));
  });
}
