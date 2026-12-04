import { z } from "zod";
import { getDb, newId, nowIso, type DbRow } from "./db";
import { getDocument } from "./documents";
import { BadRequestError, ForbiddenError, NotFoundError } from "./http";
import { MAX_COMMENT_LENGTH, type CommentEntry, type User } from "./types";

export const addCommentSchema = z.object({ body: z.string().trim().min(1, "Comment cannot be empty").max(MAX_COMMENT_LENGTH), quote: z.string().max(500).optional() });
export const resolveCommentSchema = z.object({ resolved: z.boolean() });

async function access(user: User, docId: string) {
  const doc = await getDocument(user, docId);
  if (!doc) throw new NotFoundError();
  return doc;
}

function mapComment(row: DbRow): CommentEntry {
  return { id: String(row.id), author: { id: String(row.user_id), name: String(row.name), email: String(row.email) }, quote: String(row.quote), body: String(row.body), resolved: Number(row.resolved) === 1, createdAt: String(row.created_at) };
}

const selectComments = `SELECT c.id, c.user_id, c.quote, c.body, c.resolved, c.created_at, u.name, u.email
  FROM comments c JOIN users u ON u.id = c.user_id WHERE c.document_id = ?`;

async function findComment(docId: string, commentId: string): Promise<CommentEntry> {
  const db = await getDb();
  const result = await db.execute({ sql: `${selectComments} AND c.id = ?`, args: [docId, commentId] });
  if (!result.rows[0]) throw new NotFoundError("Comment not found");
  return mapComment(result.rows[0]);
}

export async function listComments(user: User, docId: string): Promise<CommentEntry[]> {
  await access(user, docId);
  const db = await getDb();
  const result = await db.execute({ sql: `${selectComments} ORDER BY c.created_at ASC, c.id ASC`, args: [docId] });
  return result.rows.map(mapComment);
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
  await db.execute({ sql: "DELETE FROM comments WHERE document_id = ? AND id = ?", args: [docId, commentId] });
}
