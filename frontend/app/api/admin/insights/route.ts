import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getLeadershipSession } from "@/lib/leadership";
import type { LeadershipInsights } from "@/lib/types";

export async function GET() {
  const leader = await getLeadershipSession();
  if (!leader) return NextResponse.json({ error: "Leadership access required." }, { status: 403 });

  const totals = db.prepare(`
    SELECT
      COUNT(*) AS ideas,
      COALESCE((SELECT COUNT(*) FROM votes), 0) AS votes,
      COALESCE((SELECT COUNT(*) FROM comments), 0) AS comments,
      COALESCE(SUM(estimated_budget), 0) AS requested_budget
    FROM ideas
  `).get() as LeadershipInsights["totals"];

  const statusCounts = db.prepare(`
    SELECT status, COUNT(*) AS count
    FROM ideas
    GROUP BY status
  `).all() as LeadershipInsights["statusCounts"];

  const trendingCategories = db.prepare(`
    SELECT
      i.category,
      COUNT(DISTINCT i.id) AS idea_count,
      COUNT(DISTINCT v.id) AS votes,
      COUNT(DISTINCT c.id) AS comments,
      COUNT(DISTINCT v.id) * 2 + COUNT(DISTINCT c.id) * 3 + COUNT(DISTINCT i.id) AS interest_score
    FROM ideas i
    LEFT JOIN votes v ON v.idea_id = i.id
    LEFT JOIN comments c ON c.idea_id = i.id
    GROUP BY i.category
    ORDER BY interest_score DESC, idea_count DESC, i.category ASC
    LIMIT 6
  `).all() as LeadershipInsights["trendingCategories"];

  const topIdeas = db.prepare(`
    SELECT
      i.id,
      i.title,
      i.category,
      COUNT(DISTINCT v.id) AS vote_count,
      COUNT(DISTINCT c.id) AS comment_count,
      COUNT(DISTINCT v.id) * 2 + COUNT(DISTINCT c.id) * 3 AS interest_score
    FROM ideas i
    LEFT JOIN votes v ON v.idea_id = i.id
    LEFT JOIN comments c ON c.idea_id = i.id
    GROUP BY i.id
    ORDER BY interest_score DESC, i.submitted_at DESC, i.id DESC
    LIMIT 5
  `).all() as LeadershipInsights["topIdeas"];

  return NextResponse.json({ insights: { totals, statusCounts, trendingCategories, topIdeas } });
}
