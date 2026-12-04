import { NextResponse } from "next/server";
import { createDocument, listDocuments } from "@/lib/documents";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    const q = new URL(req.url).searchParams.get("q") ?? undefined;
    return NextResponse.json(await listDocuments(user, q));
  });
}

export function POST(req: Request) {
  return handle(async () => {
    const user = await requireUser();
    // An empty body is fine: it creates "Untitled document".
    const text = await req.text();
    let body: unknown = {};
    if (text.trim()) {
      try {
        body = JSON.parse(text);
      } catch {
        return NextResponse.json({ error: "Request body must be valid JSON" }, { status: 400 });
      }
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return NextResponse.json({ error: "Request body must be a JSON object" }, { status: 400 });
    }
    const { title, content } = body as { title?: unknown; content?: unknown };
    const doc = await createDocument(user, {
      title: title as string | undefined,
      content: content as string | undefined,
    });
    return NextResponse.json(doc, { status: 201 });
  });
}
