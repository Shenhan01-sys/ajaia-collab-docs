import { deleteReply } from "@/lib/comments";
import { handle, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string; commentId: string; replyId: string }> };

export function DELETE(_req: Request, { params }: Context) {
  return handle(async () => {
    const user = await requireUser();
    const { id, commentId, replyId } = await params;
    await deleteReply(user, id, commentId, replyId);
    return new Response(null, { status: 204 });
  });
}
