import { NextResponse } from "next/server";
import { shareBodySchema, upsertShare } from "@/lib/documents";
import { handle, parseJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const { email, role } = await parseJson(req, shareBodySchema);
    return NextResponse.json(await upsertShare(user, id, email, role));
  });
}
