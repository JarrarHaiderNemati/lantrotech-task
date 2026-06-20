export type Comment = {
  id: number;
  content: string;
  created_at: string;
  author_name: string;
};

export type IdeaStatus = "SUBMITTED" | "REVIEWING" | "APPROVED" | "FUNDING" | "ARCHIVED";

export type Idea = {
  id: number;
  author_id: number;
  author_name: string;
  title: string;
  description: string;
  estimated_budget: number;
  required_team_size: number;
  expected_impact: string;
  category: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  status: IdeaStatus;
  submitted_at: string;
  vote_count: number;
  has_voted: number;
  tags: string[];
  attachment?: { file_name: string; file_url: string };
  comments: Comment[];
};

export type LeadershipInsights = {
  totals: {
    ideas: number;
    votes: number;
    comments: number;
    requested_budget: number;
  };
  statusCounts: { status: IdeaStatus; count: number }[];
  trendingCategories: {
    category: string;
    idea_count: number;
    votes: number;
    comments: number;
    interest_score: number;
  }[];
  topIdeas: {
    id: number;
    title: string;
    category: string;
    vote_count: number;
    comment_count: number;
    interest_score: number;
  }[];
};

export type AIInsight = {
  idea_id: number;
  title: string;
  category: string;
  feasibility_score: number;
  roi_score: number;
  overall_score: number;
  theme: string;
  rationale: string;
  recommended_skills: string[];
  recommended_teams: string[];
  risks: string[];
  provider: "groq" | "openai" | "local";
  generated_at: string;
};
