import { NextResponse } from "next/server";
import { generalAccessSchema, setGeneralAccess } from "@/lib/documents";
import { handle, parseJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const { access } = await parseJson(req, generalAccessSchema);
    return NextResponse.json(await setGeneralAccess(user, id, access));
  });
}
