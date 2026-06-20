import OpenAI from "openai";
import { db } from "@/lib/db";
import type { AIInsight } from "@/lib/types";

type IdeaForAnalysis = {
  id: number;
  title: string;
  description: string;
  estimated_budget: number;
  required_team_size: number;
  expected_impact: string;
  category: string;
  priority: string;
  vote_count: number;
  comment_count: number;
  comments: string;
  tags: string;
};

type ModelInsight = Omit<AIInsight, "idea_id" | "title" | "category" | "provider" | "generated_at">;

const themeRules = [
  { theme: "Data & AI", words: [" ai ", "artificial", "data", "analytics", "predict", "machine learning", "chatbot"] },
  { theme: "Automation & Efficiency", words: ["automat", "workflow", "efficien", "streamlin", "process", "bot"] },
  { theme: "Customer Experience", words: ["customer", "client", "support", "experience", "service"] },
  { theme: "People & Culture", words: ["employee", "people", "culture", "onboard", "learning", "hiring"] },
  { theme: "Internal Tools", words: ["internal", "tool", "dashboard", "portal", "workspace"] },
  { theme: "Sustainability", words: ["sustain", "carbon", "energy", "waste", "green"] }
];

const skillRules = [
  { words: [" ai ", "chatbot", "predict", "machine learning"], skills: ["AI/ML engineering", "Data engineering", "Prompt design"], teams: ["Data & AI", "Engineering"] },
  { words: ["customer", "client", "support"], skills: ["Customer research", "Product design", "Product management"], teams: ["Product", "Customer Experience"] },
  { words: ["automat", "workflow", "process"], skills: ["Process analysis", "Backend engineering", "Systems integration"], teams: ["Operations", "Engineering"] },
  { words: ["employee", "onboard", "hiring", "culture"], skills: ["People operations", "Change management", "UX design"], teams: ["People & Culture", "Product"] },
  { words: ["data", "analytics", "dashboard"], skills: ["Data analysis", "Business intelligence", "Data visualization"], teams: ["Data & AI", "Strategy"] }
];

function clamp(value: number) {
  return Math.max(1, Math.min(100, Math.round(value)));
}

function localInsight(idea: IdeaForAnalysis): ModelInsight {
  const text = ` ${idea.title} ${idea.description} ${idea.expected_impact} ${idea.comments} ${idea.tags} `.toLowerCase();
  const theme = themeRules.find((rule) => rule.words.some((word) => text.includes(word)))?.theme || "Business Innovation";
  const matches = skillRules.filter((rule) => rule.words.some((word) => text.includes(word)));
  const skills = [...new Set(matches.flatMap((match) => match.skills))].slice(0, 5);
  const teams = [...new Set(matches.flatMap((match) => match.teams))].slice(0, 4);
  if (!skills.length) skills.push("Product management", "Business analysis", "Software engineering");
  if (!teams.length) teams.push("Product", "Engineering");

  const budgetPenalty = Math.min(35, Math.log10(Math.max(idea.estimated_budget, 1000) / 1000 + 1) * 14);
  const teamPenalty = Math.min(25, idea.required_team_size * 2.5);
  const clarityBonus = Math.min(18, (idea.description.length + idea.expected_impact.length) / 45);
  const feasibility = clamp(90 - budgetPenalty - teamPenalty + clarityBonus);
  const engagement = Math.min(30, idea.vote_count * 4 + idea.comment_count * 3);
  const priorityBonus = idea.priority === "HIGH" ? 12 : idea.priority === "MEDIUM" ? 7 : 3;
  const roi = clamp(45 + engagement + priorityBonus + Math.min(15, idea.expected_impact.length / 25) - budgetPenalty / 2);
  const overall = clamp(feasibility * 0.45 + roi * 0.55);

  const risks = [
    idea.estimated_budget > 100000 ? "High upfront investment requires staged validation." : "Validate cost assumptions with a short discovery phase.",
    idea.required_team_size > 8 ? "Cross-team coordination may slow delivery." : "Confirm key team capacity before committing.",
    idea.vote_count < 3 ? "Limited backing data; gather more stakeholder validation." : "Strong interest may increase scope expectations."
  ];

  return {
    feasibility_score: feasibility,
    roi_score: roi,
    overall_score: overall,
    theme,
    rationale: `${theme} opportunity with ${idea.vote_count} employee backing vote${idea.vote_count === 1 ? "" : "s"}. The score balances the stated impact against a $${idea.estimated_budget.toLocaleString()} budget and a ${idea.required_team_size}-person team.`,
    recommended_skills: skills,
    recommended_teams: teams,
    risks
  };
}

const insightSchema = {
  type: "object" as const,
  additionalProperties: false,
  properties: {
    feasibility_score: { type: "integer" as const, minimum: 1, maximum: 100 },
    roi_score: { type: "integer" as const, minimum: 1, maximum: 100 },
    overall_score: { type: "integer" as const, minimum: 1, maximum: 100 },
    theme: { type: "string" as const },
    rationale: { type: "string" as const },
    recommended_skills: { type: "array" as const, items: { type: "string" as const } },
    recommended_teams: { type: "array" as const, items: { type: "string" as const } },
    risks: { type: "array" as const, items: { type: "string" as const } }
  },
  required: ["feasibility_score", "roi_score", "overall_score", "theme", "rationale", "recommended_skills", "recommended_teams", "risks"]
};

async function groqInsight(idea: IdeaForAnalysis): Promise<ModelInsight> {
  const client = new OpenAI({
    apiKey: process.env.GROQ_API_KEY,
    baseURL: "https://api.groq.com/openai/v1"
  });
  const response = await client.chat.completions.create({
    model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
    messages: [
      {
        role: "system",
        content: "You are a pragmatic innovation portfolio analyst. Score conservatively. Return only valid JSON matching the requested keys. Scores are integers from 1 to 100. Theme must be a concise broader innovation theme. Recommendations must be specific but brief."
      },
      {
        role: "user",
        content: JSON.stringify({
          task: "Assess feasibility, ROI, innovation theme, resource needs, and delivery risks.",
          idea
        })
      }
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "idea_insight",
        strict: true,
        schema: insightSchema
      }
    }
  });
  const content = response.choices[0]?.message?.content;
  if (!content) throw new Error("Groq returned an empty analysis.");
  return JSON.parse(content) as ModelInsight;
}

function ideasForAnalysis(): IdeaForAnalysis[] {
  return db.prepare(`
    SELECT
      i.id, i.title, i.description, i.estimated_budget, i.required_team_size,
      i.expected_impact, i.category, i.priority,
      COUNT(DISTINCT v.id) AS vote_count,
      COUNT(DISTINCT c.id) AS comment_count,
      COALESCE(GROUP_CONCAT(DISTINCT c.content), '') AS comments,
      COALESCE(GROUP_CONCAT(DISTINCT t.name), '') AS tags
    FROM ideas i
    LEFT JOIN votes v ON v.idea_id = i.id
    LEFT JOIN comments c ON c.idea_id = i.id
    LEFT JOIN idea_tags it ON it.idea_id = i.id
    LEFT JOIN tags t ON t.id = it.tag_id
    WHERE i.status != 'ARCHIVED'
    GROUP BY i.id
  `).all() as IdeaForAnalysis[];
}

export async function generateInsights() {
  const ideas = ideasForAnalysis();
  const useGroq = Boolean(process.env.GROQ_API_KEY);
  const save = db.prepare(`
    INSERT INTO idea_ai_insights (
      idea_id, feasibility_score, roi_score, overall_score, theme, rationale,
      recommended_skills, recommended_teams, risks, provider, generated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(idea_id) DO UPDATE SET
      feasibility_score=excluded.feasibility_score,
      roi_score=excluded.roi_score,
      overall_score=excluded.overall_score,
      theme=excluded.theme,
      rationale=excluded.rationale,
      recommended_skills=excluded.recommended_skills,
      recommended_teams=excluded.recommended_teams,
      risks=excluded.risks,
      provider=excluded.provider,
      generated_at=CURRENT_TIMESTAMP
  `);

  for (const idea of ideas) {
    let insight: ModelInsight;
    let provider: "groq" | "local" = "local";
    try {
      insight = useGroq ? await groqInsight(idea) : localInsight(idea);
      if (useGroq) provider = "groq";
    } catch (error) {
      console.error("Groq analysis failed; using local fallback.", error);
      insight = localInsight(idea);
    }
    save.run(
      idea.id, clamp(insight.feasibility_score), clamp(insight.roi_score),
      clamp(insight.overall_score), insight.theme, insight.rationale,
      JSON.stringify(insight.recommended_skills), JSON.stringify(insight.recommended_teams),
      JSON.stringify(insight.risks), provider
    );
  }

  return getInsights();
}

export function getInsights(): AIInsight[] {
  const rows = db.prepare(`
    SELECT ai.*, i.title, i.category
    FROM idea_ai_insights ai
    JOIN ideas i ON i.id = ai.idea_id
    WHERE i.status != 'ARCHIVED'
    ORDER BY ai.overall_score DESC, ai.roi_score DESC, i.id DESC
  `).all() as (Omit<AIInsight, "recommended_skills" | "recommended_teams" | "risks"> & {
    recommended_skills: string;
    recommended_teams: string;
    risks: string;
  })[];
  return rows.map((row) => ({
    ...row,
    recommended_skills: JSON.parse(row.recommended_skills),
    recommended_teams: JSON.parse(row.recommended_teams),
    risks: JSON.parse(row.risks)
  }));
}
