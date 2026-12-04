import { NextResponse } from "next/server";
import { deleteDocument, getDocument, updateDocument, updateDocumentSchema } from "@/lib/documents";
import { NotFoundError, handle, parseJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const doc = await getDocument(user, id);
    if (!doc) throw new NotFoundError();
    return NextResponse.json(doc);
  });
}

export function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const patch = await parseJson(req, updateDocumentSchema);
    return NextResponse.json(await updateDocument(user, id, patch));
  });
}

export function DELETE(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const param = new URL(req.url).searchParams.get("permanent");
    const permanent = param === "1" || param === "true";
    await deleteDocument(user, id, { permanent });
    return new NextResponse(null, { status: 204 });
  });
}
