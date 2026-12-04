import { createDocument } from "@/lib/documents";
import { handle, HttpError, requireUser } from "@/lib/http";
import { convertUpload, ImportError } from "@/lib/import";
import { MAX_UPLOAD_BYTES } from "@/lib/types";

export async function POST(request: Request): Promise<Response> {
  return handle(async () => {
    const user = await requireUser();
    let form: FormData;
    try { form = await request.formData(); } catch { throw new HttpError(400, "Expected multipart form data"); }
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError(400, "A file is required");
    if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "File is too large");
    try {
      const { title, html } = await convertUpload(file.name, new Uint8Array(await file.arrayBuffer()));
      const document = await createDocument(user, { title, content: html });
      return Response.json(document, { status: 201 });
    } catch (error) {
      if (error instanceof ImportError) throw new HttpError(error.status, error.message);
      throw error;
    }
  });
}
