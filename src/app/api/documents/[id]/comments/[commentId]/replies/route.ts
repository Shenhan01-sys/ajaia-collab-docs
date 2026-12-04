import { addReply, addReplySchema } from "@/lib/comments";
import { handle, parseJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string; commentId: string }> };

export function POST(req: Request, { params }: Context) {
  return handle(async () => {
    const user = await requireUser();
    const { id, commentId } = await params;
    const { body } = await parseJson(req, addReplySchema);
    return Response.json(await addReply(user, id, commentId, { body }), { status: 201 });
  });
}
