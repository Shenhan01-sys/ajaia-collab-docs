import { z } from "zod";
import { getDb, newId, nowIso, type DbRow } from "./db";
import { getDocument } from "./documents";
import { BadRequestError, ForbiddenError, NotFoundError } from "./http";
import { MAX_COMMENT_LENGTH, type CommentEntry, type CommentReply, type User } from "./types";

export const addCommentSchema = z.object({ body: z.string().trim().min(1, "Comment cannot be empty").max(MAX_COMMENT_LENGTH), quote: z.string().max(500).optional() });
export const addReplySchema = z.object({ body: z.string().trim().min(1, "Reply cannot be empty").max(MAX_COMMENT_LENGTH) });
export const resolveCommentSchema = z.object({ resolved: z.boolean() });

async function access(user: User, docId: string) {
  const doc = await getDocument(user, docId);
  if (!doc) throw new NotFoundError();
  return doc;
}

function mapReply(row: DbRow): CommentReply {
  return {
    id: String(row.id),
    commentId: String(row.comment_id),
    author: { id: String(row.user_id), name: String(row.name), email: String(row.email) },
    body: String(row.body),
    createdAt: String(row.created_at),
  };
}

function mapComment(row: DbRow, replies: CommentReply[] = []): CommentEntry {
  return { id: String(row.id), author: { id: String(row.user_id), name: String(row.name), email: String(row.email) }, quote: String(row.quote), body: String(row.body), resolved: Number(row.resolved) === 1, createdAt: String(row.created_at), replies };
}

const selectComments = `SELECT c.id, c.user_id, c.quote, c.body, c.resolved, c.created_at, u.name, u.email
  FROM comments c JOIN users u ON u.id = c.user_id WHERE c.document_id = ?`;

const selectReplies = `SELECT r.id, r.comment_id, r.user_id, r.body, r.created_at, u.name, u.email
  FROM comment_replies r JOIN users u ON u.id = r.user_id WHERE r.document_id = ?`;

async function findComment(docId: string, commentId: string): Promise<CommentEntry> {
  const db = await getDb();
  const [commentRes, repliesRes] = await Promise.all([
    db.execute({ sql: `${selectComments} AND c.id = ?`, args: [docId, commentId] }),
    db.execute({ sql: `${selectReplies} AND r.comment_id = ? ORDER BY r.created_at ASC, r.id ASC`, args: [docId, commentId] }),
  ]);
  if (!commentRes.rows[0]) throw new NotFoundError("Comment not found");
  return mapComment(commentRes.rows[0], repliesRes.rows.map(mapReply));
}

async function findReply(docId: string, commentId: string, replyId: string): Promise<CommentReply> {
  const db = await getDb();
  const result = await db.execute({
    sql: `${selectReplies} AND r.comment_id = ? AND r.id = ?`,
    args: [docId, commentId, replyId],
  });
  if (!result.rows[0]) throw new NotFoundError("Reply not found");
  return mapReply(result.rows[0]);
}

export async function listComments(user: User, docId: string): Promise<CommentEntry[]> {
  await access(user, docId);
  const db = await getDb();
  const [commentsRes, repliesRes] = await Promise.all([
    db.execute({ sql: `${selectComments} ORDER BY c.created_at ASC, c.id ASC`, args: [docId] }),
    db.execute({ sql: `${selectReplies} ORDER BY r.created_at ASC, r.id ASC`, args: [docId] }),
  ]);
  const byComment = new Map<string, CommentReply[]>();
  for (const row of repliesRes.rows) {
    const reply = mapReply(row);
    const list = byComment.get(reply.commentId);
    if (list) list.push(reply);
    else byComment.set(reply.commentId, [reply]);
  }
  return commentsRes.rows.map((row) => mapComment(row, byComment.get(String(row.id)) ?? []));
}

export async function addComment(user: User, docId: string, input: { quote?: string; body: string }): Promise<CommentEntry> {
  await access(user, docId);
  const parsed = addCommentSchema.safeParse(input);
  if (!parsed.success) throw new BadRequestError(parsed.error.issues[0].message);
  const db = await getDb();
  const id = newId();
  await db.execute({ sql: "INSERT INTO comments (id, document_id, user_id, quote, body, resolved, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)", args: [id, docId, user.id, parsed.data.quote ?? "", parsed.data.body, 0, nowIso()] });
  return findComment(docId, id);
}

export async function addReply(user: User, docId: string, commentId: string, input: { body: string }): Promise<CommentReply> {
  await access(user, docId);
  await findComment(docId, commentId);
  const parsed = addReplySchema.safeParse(input);
  if (!parsed.success) throw new BadRequestError(parsed.error.issues[0].message);
  const db = await getDb();
  const id = newId();
  await db.execute({
    sql: "INSERT INTO comment_replies (id, comment_id, document_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    args: [id, commentId, docId, user.id, parsed.data.body, nowIso()],
  });
  return findReply(docId, commentId, id);
}

export async function setResolved(user: User, docId: string, commentId: string, resolved: boolean): Promise<CommentEntry> {
  const doc = await access(user, docId);
  const comment = await findComment(docId, commentId);
  if (doc.role === "viewer" && comment.author.id !== user.id) throw new ForbiddenError();
  if (typeof resolved !== "boolean") throw new BadRequestError("Resolved must be a boolean");
  const db = await getDb();
  await db.execute({ sql: "UPDATE comments SET resolved = ? WHERE document_id = ? AND id = ?", args: [resolved ? 1 : 0, docId, commentId] });
  return findComment(docId, commentId);
}

export async function deleteComment(user: User, docId: string, commentId: string): Promise<void> {
  const doc = await access(user, docId);
  const comment = await findComment(docId, commentId);
  if (doc.role !== "owner" && comment.author.id !== user.id) throw new ForbiddenError();
  const db = await getDb();
  await db.batch(
    [
      { sql: "DELETE FROM comment_replies WHERE document_id = ? AND comment_id = ?", args: [docId, commentId] },
      { sql: "DELETE FROM comments WHERE document_id = ? AND id = ?", args: [docId, commentId] },
    ],
    "write",
  );
}

export async function deleteReply(user: User, docId: string, commentId: string, replyId: string): Promise<void> {
  const doc = await access(user, docId);
  const reply = await findReply(docId, commentId, replyId);
  if (doc.role !== "owner" && reply.author.id !== user.id) throw new ForbiddenError();
  const db = await getDb();
  await db.execute({ sql: "DELETE FROM comment_replies WHERE document_id = ? AND comment_id = ? AND id = ?", args: [docId, commentId, replyId] });
}
