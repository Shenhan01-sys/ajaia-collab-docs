import { NextResponse } from "next/server";
import { handle, requireUser } from "@/lib/http";
import { restoreVersion } from "@/lib/versions";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string; versionId: string }> };

export function POST(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id, versionId } = await params;
    return NextResponse.json(await restoreVersion(user, id, versionId));
  });
}
