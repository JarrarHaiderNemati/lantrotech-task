import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const ideaId = Number((await context.params).id);
  if (!Number.isInteger(ideaId)) return NextResponse.json({ error: "Invalid idea." }, { status: 400 });
  const idea = db.prepare("SELECT id FROM ideas WHERE id = ?").get(ideaId);
  if (!idea) return NextResponse.json({ error: "Idea not found." }, { status: 404 });

  const existing = db.prepare("SELECT id FROM votes WHERE idea_id = ? AND user_id = ?")
    .get(ideaId, session.userId);
  if (existing) {
    db.prepare("DELETE FROM votes WHERE idea_id = ? AND user_id = ?").run(ideaId, session.userId);
    return NextResponse.json({ voted: false });
  }
  db.prepare("INSERT INTO votes (idea_id, user_id) VALUES (?, ?)").run(ideaId, session.userId);
  return NextResponse.json({ voted: true });
}
