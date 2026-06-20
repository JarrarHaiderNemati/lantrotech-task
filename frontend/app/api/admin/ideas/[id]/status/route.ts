import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getLeadershipSession } from "@/lib/leadership";
import type { IdeaStatus } from "@/lib/types";

const allowedStatuses: IdeaStatus[] = [
  "SUBMITTED",
  "REVIEWING",
  "APPROVED",
  "FUNDING",
  "ARCHIVED"
];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const leader = await getLeadershipSession();
  if (!leader) return NextResponse.json({ error: "Leadership access required." }, { status: 403 });

  const ideaId = Number((await context.params).id);
  const body = await request.json().catch(() => null);
  const status = body?.status as IdeaStatus;
  if (!Number.isInteger(ideaId) || !allowedStatuses.includes(status)) {
    return NextResponse.json({ error: "Invalid idea or status." }, { status: 400 });
  }

  const idea = db.prepare("SELECT status FROM ideas WHERE id = ?").get(ideaId) as
    | { status: IdeaStatus }
    | undefined;
  if (!idea) return NextResponse.json({ error: "Idea not found." }, { status: 404 });
  if (idea.status === status) return NextResponse.json({ status });

  db.transaction(() => {
    db.prepare("UPDATE ideas SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(status, ideaId);
    db.prepare(`
      INSERT INTO idea_status_history (idea_id, changed_by, from_status, to_status)
      VALUES (?, ?, ?, ?)
    `).run(ideaId, leader.userId, idea.status, status);
    if (status === "ARCHIVED") {
      db.prepare("DELETE FROM idea_ai_insights WHERE idea_id = ?").run(ideaId);
    }
  })();

  return NextResponse.json({ status });
}
