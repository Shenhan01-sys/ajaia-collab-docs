import { getDocument } from "@/lib/documents";
import { htmlToMarkdown, safeFilename } from "@/lib/export";
import { NotFoundError, handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Downloads the document as Markdown. Needs read access (404 otherwise). */
export function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const doc = await getDocument(user, id);
    if (!doc) throw new NotFoundError();
    const base = safeFilename(doc.title);
    const utf8 = encodeURIComponent(`${doc.title.trim() || "document"}.md`).replace(
      /['()*]/g,
      (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
    );
    return new Response(htmlToMarkdown(doc.content), {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.md"; filename*=UTF-8''${utf8}`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
