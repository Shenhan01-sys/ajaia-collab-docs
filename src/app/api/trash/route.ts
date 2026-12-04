import { NextResponse } from "next/server";
import { listTrash } from "@/lib/documents";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Lists documents currently in the signed-in owner's Trash. */
export function GET() {
  return handle(async () => {
    const user = await requireUser();
    return NextResponse.json({ documents: await listTrash(user) });
  });
}
