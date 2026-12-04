import { marked } from "marked";
import mammoth from "mammoth";
import { ALLOWED_UPLOAD_EXTENSIONS, MAX_TITLE_LENGTH, MAX_UPLOAD_BYTES } from "./types";

export class ImportError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export async function convertUpload(fileName: string, bytes: Uint8Array): Promise<{ title: string; html: string }> {
  const match = /\.[^.]*$/.exec(fileName);
  const extension = match?.[0].toLowerCase() ?? "";
  if (!(ALLOWED_UPLOAD_EXTENSIONS as readonly string[]).includes(extension)) throw new ImportError(415, "Unsupported file type");
  if (bytes.byteLength > MAX_UPLOAD_BYTES) throw new ImportError(413, "File is too large");
  if (!bytes.byteLength) throw new ImportError(400, "File is empty");
  const title = fileName.slice(0, -extension.length).trim().slice(0, MAX_TITLE_LENGTH).trim() || "Imported document";
  if (extension === ".docx") {
    try {
      // mammoth drops underline by default; keep it because the editor supports it.
      const result = await mammoth.convertToHtml(
        { buffer: Buffer.from(bytes) },
        { styleMap: ["u => u"] },
      );
      return { title, html: result.value };
    } catch { throw new ImportError(400, "Invalid DOCX file"); }
  }
  const content = new TextDecoder().decode(bytes);
  if (!content.trim()) throw new ImportError(400, "File is empty");
  if (extension === ".txt") return { title, html: content.trim().split(/\r?\n\s*\r?\n/).map(p => `<p>${escapeHtml(p).replace(/\r?\n/g, "<br>")}</p>`).join("") };
  const renderer = new marked.Renderer();
  renderer.html = ({ text }) => escapeHtml(text);
  return { title, html: await marked.parse(content, { renderer }) };
}
