import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { Idea, Comment } from "@/lib/types";

type IdeaRow = Omit<Idea, "tags" | "comments" | "attachment">;

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rows = db.prepare(`
    SELECT i.*, u.name AS author_name,
      COUNT(DISTINCT v.id) AS vote_count,
      MAX(CASE WHEN v.user_id = ? THEN 1 ELSE 0 END) AS has_voted
    FROM ideas i
    JOIN users u ON u.id = i.author_id
    LEFT JOIN votes v ON v.idea_id = i.id
    GROUP BY i.id
    ORDER BY i.submitted_at DESC, i.id DESC
  `).all(session.userId) as IdeaRow[];

  const tagQuery = db.prepare(`
    SELECT t.name FROM tags t JOIN idea_tags it ON it.tag_id = t.id WHERE it.idea_id = ?
  `);
  const commentQuery = db.prepare(`
    SELECT c.id, c.content, c.created_at, u.name AS author_name
    FROM comments c JOIN users u ON u.id = c.author_id
    WHERE c.idea_id = ? ORDER BY c.created_at ASC
  `);
  const attachmentQuery = db.prepare(
    "SELECT file_name, file_url FROM attachments WHERE idea_id = ? LIMIT 1"
  );

  const ideas: Idea[] = rows.map((row) => ({
    ...row,
    tags: (tagQuery.all(row.id) as { name: string }[]).map((tag) => tag.name),
    comments: commentQuery.all(row.id) as Comment[],
    attachment: attachmentQuery.get(row.id) as Idea["attachment"]
  }));
  return NextResponse.json({ ideas });
}

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
    }
    const {
      title, description, estimatedBudget, requiredTeamSize, expectedImpact,
      category, tags = [], priority, attachmentUrl, attachmentName
    } = body;
    const budget = Number(estimatedBudget);
    const teamSize = Number(requiredTeamSize);
    const validAttachment = !attachmentUrl || (
      typeof attachmentUrl === "string" &&
      /^https?:\/\//i.test(attachmentUrl.trim())
    );

    if (
      typeof title !== "string" || !title.trim() || title.trim().length > 120 ||
      typeof description !== "string" || !description.trim() || description.trim().length > 1500 ||
      typeof expectedImpact !== "string" || !expectedImpact.trim() || expectedImpact.trim().length > 1000 ||
      typeof category !== "string" || !category.trim() || category.trim().length > 80 ||
      !Number.isFinite(budget) || budget < 0 || budget > 1_000_000_000 ||
      !Number.isInteger(teamSize) || teamSize < 1 || teamSize > 1000 ||
      !Array.isArray(tags) || !["LOW", "MEDIUM", "HIGH"].includes(priority) ||
      !validAttachment
    ) {
      return NextResponse.json({ error: "Please complete all required fields." }, { status: 400 });
    }

    const createIdea = db.transaction(() => {
      const result = db.prepare(`
        INSERT INTO ideas (
          author_id, title, description, estimated_budget, required_team_size,
          expected_impact, category, priority
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        session.userId, title.trim(), description.trim(), budget,
        teamSize, expectedImpact.trim(), category.trim(), priority
      );
      const ideaId = Number(result.lastInsertRowid);

      const insertTag = db.prepare("INSERT OR IGNORE INTO tags (name) VALUES (?)");
      const getTag = db.prepare("SELECT id FROM tags WHERE name = ? COLLATE NOCASE");
      const linkTag = db.prepare("INSERT OR IGNORE INTO idea_tags (idea_id, tag_id) VALUES (?, ?)");
      for (const rawTag of tags.slice(0, 8)) {
        const tag = String(rawTag).trim();
        if (!tag) continue;
        insertTag.run(tag);
        const saved = getTag.get(tag) as { id: number };
        linkTag.run(ideaId, saved.id);
      }

      if (attachmentUrl?.trim()) {
        db.prepare("INSERT INTO attachments (idea_id, file_name, file_url) VALUES (?, ?, ?)")
          .run(ideaId, attachmentName?.trim() || "Attachment", attachmentUrl.trim());
      }
      return ideaId;
    });

    return NextResponse.json({ id: createIdea() }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not submit idea." }, { status: 500 });
  }
}
