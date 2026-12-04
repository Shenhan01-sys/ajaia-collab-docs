import { deleteComment, resolveCommentSchema, setResolved } from "@/lib/comments";
import { handle, parseJson, requireUser } from "@/lib/http";

type Context = { params: Promise<{ id: string; commentId: string }> };
export function PATCH(req: Request, { params }: Context) {
  return handle(async () => {
    const user = await requireUser();
    const { id, commentId } = await params;
    const { resolved } = await parseJson(req, resolveCommentSchema);
    return Response.json(await setResolved(user, id, commentId, resolved));
  });
}
export function DELETE(_req: Request, { params }: Context) {
  return handle(async () => {
    const user = await requireUser();
    const { id, commentId } = await params;
    await deleteComment(user, id, commentId);
    return new Response(null, { status: 204 });
  });
}
