import { addComment, addCommentSchema, listComments } from "@/lib/comments";
import { handle, parseJson, requireUser } from "@/lib/http";

export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export function GET(_req: Request, { params }: Context) {
  return handle(async () => Response.json(await listComments(await requireUser(), (await params).id)));
}
export function POST(req: Request, { params }: Context) {
  return handle(async () => {
    const user = await requireUser();
    const { id } = await params;
    return Response.json(await addComment(user, id, await parseJson(req, addCommentSchema)), { status: 201 });
  });
}
