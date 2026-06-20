import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ideaId = Number((await context.params).id);
  const body = await request.json().catch(() => null);
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (!Number.isInteger(ideaId) || !content || content.length > 1000) {
    return NextResponse.json({ error: "A valid comment is required." }, { status: 400 });
  }
  const idea = db.prepare("SELECT id FROM ideas WHERE id = ?").get(ideaId);
  if (!idea) return NextResponse.json({ error: "Idea not found." }, { status: 404 });

  const result = db.prepare(
    "INSERT INTO comments (idea_id, author_id, content) VALUES (?, ?, ?)"
  ).run(ideaId, session.userId, content);

  const comment = db.prepare(`
    SELECT c.id, c.content, c.created_at, u.name AS author_name
    FROM comments c
    JOIN users u ON u.id = c.author_id
    WHERE c.id = ?
  `).get(result.lastInsertRowid);

  return NextResponse.json({ comment }, { status: 201 });
}
