import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";
import { listVersions } from "@/lib/versions";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    return NextResponse.json(await listVersions(user, id));
  });
}
