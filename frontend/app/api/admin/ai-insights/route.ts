import { NextResponse } from "next/server";
import { getLeadershipSession } from "@/lib/leadership";
import { generateInsights, getInsights } from "@/lib/ai-insights";

export async function GET() {
  const leader = await getLeadershipSession();
  if (!leader) return NextResponse.json({ error: "Leadership access required." }, { status: 403 });
  return NextResponse.json({ insights: getInsights() });
}

export async function POST() {
  const leader = await getLeadershipSession();
  if (!leader) return NextResponse.json({ error: "Leadership access required." }, { status: 403 });
  const insights = await generateInsights();
  return NextResponse.json({
    insights,
    mode: process.env.GROQ_API_KEY ? "groq" : "local"
  });
}
