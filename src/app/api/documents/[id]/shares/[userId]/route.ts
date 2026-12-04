import { NextResponse } from "next/server";
import { removeShare } from "@/lib/documents";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string; userId: string }> },
) {
  return handle(async () => {
    const user = await requireUser();
    const { id, userId } = await params;
    return NextResponse.json(await removeShare(user, id, userId));
  });
}
