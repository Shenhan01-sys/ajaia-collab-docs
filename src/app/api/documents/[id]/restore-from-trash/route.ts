import { NextResponse } from "next/server";
import { restoreFromTrash } from "@/lib/documents";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Restores a trashed document owned by the caller back to active documents. */
export function POST(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    return NextResponse.json(await restoreFromTrash(user, id));
  });
}
