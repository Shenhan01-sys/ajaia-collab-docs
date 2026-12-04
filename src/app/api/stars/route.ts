import { NextResponse } from "next/server";
import { listStarredDocuments } from "@/lib/documents";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Lists active documents starred by the signed-in user. */
export function GET() {
  return handle(async () => {
    const user = await requireUser();
    const documents = await listStarredDocuments(user);
    return NextResponse.json({
      documentIds: documents.map((d) => d.id),
      documents,
    });
  });
}
