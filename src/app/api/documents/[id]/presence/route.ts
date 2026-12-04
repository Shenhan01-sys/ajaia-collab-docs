import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";
import { heartbeat, leave } from "@/lib/presence";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Heartbeat: marks the caller as present and returns who is here and the document's updatedAt. */
export function POST(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    return NextResponse.json(await heartbeat(user, id), {
      headers: { "Cache-Control": "no-store" },
    });
  });
}

/** Leave: removes the caller's own presence row. */
export function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    await leave(user, id);
    return new NextResponse(null, { status: 204 });
  });
}
