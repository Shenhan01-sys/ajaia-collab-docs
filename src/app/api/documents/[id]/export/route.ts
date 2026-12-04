import { getDocument } from "@/lib/documents";
import { htmlToMarkdown, safeFilename } from "@/lib/export";
import { htmlToDocxBuffer } from "@/lib/export-docx";
import { BadRequestError, NotFoundError, handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";

function encodeUtf8Filename(title: string, ext: string): string {
  return encodeURIComponent(`${title.trim() || "document"}.${ext}`).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/** Downloads the document as Markdown or Word (.docx). Needs read access (404 otherwise). */
export function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    const format = (new URL(req.url).searchParams.get("format") ?? "md").toLowerCase();
    if (format !== "md" && format !== "docx") {
      throw new BadRequestError("Unsupported export format; use md or docx");
    }

    const doc = await getDocument(user, id);
    if (!doc) throw new NotFoundError();

    const base = safeFilename(doc.title);
    if (format === "docx") {
      const buffer = await htmlToDocxBuffer(doc.content, doc.title);
      const utf8 = encodeUtf8Filename(doc.title, "docx");
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${base}.docx"; filename*=UTF-8''${utf8}`,
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const utf8 = encodeUtf8Filename(doc.title, "md");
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
