import { NextResponse } from "next/server";
import { z } from "zod";
import { isDocumentStarred, setDocumentStarred } from "@/lib/documents";
import { BadRequestError, handle, parseJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const starBodySchema = z.object({
  starred: z.boolean(),
});

export function GET(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    return NextResponse.json({ starred: await isDocumentStarred(user, id) });
  });
}

export function PUT(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const { starred } = await parseJson(req, starBodySchema);
    return NextResponse.json(await setDocumentStarred(user, id, starred));
  });
}

export function POST(req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const raw = (await req.text()).trim();
    let targetStarred: boolean;
    if (!raw) {
      targetStarred = !(await isDocumentStarred(user, id));
    } else {
      let body: unknown;
      try {
        body = JSON.parse(raw);
      } catch {
        throw new BadRequestError("Request body must be valid JSON");
      }
      const parsed = starBodySchema.safeParse(body);
      if (!parsed.success) throw new BadRequestError(parsed.error.issues[0].message);
      targetStarred = parsed.data.starred;
    }
    return NextResponse.json(await setDocumentStarred(user, id, targetStarred));
  });
}

export function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    return NextResponse.json(await setDocumentStarred(user, id, false));
  });
}
