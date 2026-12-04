import { NextResponse } from "next/server";
import { copyDocument } from "@/lib/documents";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

/** Creates an unshared copy owned by any caller who can read the source document. */
export function POST(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    return NextResponse.json(await copyDocument(user, id), { status: 201 });
  });
}
