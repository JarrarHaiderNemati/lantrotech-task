"use client";

import { useEffect, useState } from "react";
import {
  ArrowRight, ArrowUp, BarChart3, CheckCircle2, CircleDollarSign, Eye,
  FolderArchive, Lightbulb, LogOut, MessageCircle, Paperclip, Plus,
  RefreshCw, Search, Send, Sparkles, Target, TrendingUp, Users, Wallet,
  Wrench, X
} from "lucide-react";
import type { AIInsight, Idea, IdeaStatus, LeadershipInsights } from "@/lib/types";

type User = { userId: number; name: string; email: string; role: string };

export default function Home() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [loading, setLoading] = useState(false);
  const [workspace, setWorkspace] = useState<"ideas" | "leadership">("ideas");
  const [notice, setNotice] = useState("");

  const loadIdeas = async () => {
    try {
      const response = await fetch("/api/ideas");
      if (response.ok) setIdeas((await response.json()).ideas);
      else setNotice("Could not load ideas. Please refresh and try again.");
    } catch {
      setNotice("Network error while loading ideas.");
    }
  };

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then(({ user }) => {
      setUser(user);
      if (user) loadIdeas();
    });
  }, []);

  if (user === undefined) return <div className="center"><div className="loader" /></div>;
  if (!user) return <Auth onAuthenticated={(nextUser) => { setUser(nextUser); loadIdeas(); }} />;

  const categories = ["All", ...Array.from(new Set(ideas.map((idea) => idea.category)))];
  const filteredIdeas = ideas.filter((idea) => {
    const text = `${idea.title} ${idea.description} ${idea.tags.join(" ")}`.toLowerCase();
    return text.includes(query.toLowerCase()) && (category === "All" || idea.category === category);
  });

  const vote = async (id: number) => {
    setIdeas((current) => current.map((idea) => idea.id === id
      ? { ...idea, has_voted: idea.has_voted ? 0 : 1, vote_count: idea.vote_count + (idea.has_voted ? -1 : 1) }
      : idea
    ));
    try {
      const response = await fetch(`/api/ideas/${id}/vote`, { method: "POST" });
      if (!response.ok) {
        await loadIdeas();
        setNotice("Your vote could not be saved.");
      }
    } catch {
      await loadIdeas();
      setNotice("Network error while saving your vote.");
    }
  };

  const comment = async (id: number, content: string) => {
    if (!content.trim()) return false;
    try {
      const response = await fetch(`/api/ideas/${id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content })
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setNotice(data.error || "Your comment could not be saved.");
        return false;
      }

      const { comment: savedComment } = await response.json();
      setIdeas((current) => current.map((idea) =>
        idea.id === id
          ? { ...idea, comments: [...idea.comments, savedComment] }
          : idea
      ));
      return true;
    } catch {
      setNotice("Network error while saving your comment.");
      return false;
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
  };

  return (
    <main>
      {notice && <div className="toast" role="alert"><span>{notice}</span><button onClick={() => setNotice("")}><X size={15} /></button></div>}
      <header>
        <a className="brand"><span className="logo"><Lightbulb size={20} /></span>Sparkboard</a>
        <div className="header-actions">
          {user.role === "LEADER" && <nav className="workspace-switcher">
            <button className={workspace === "ideas" ? "active" : ""} onClick={() => setWorkspace("ideas")}>Ideas</button>
            <button className={workspace === "leadership" ? "active" : ""} onClick={() => setWorkspace("leadership")}><BarChart3 size={15} />Leadership</button>
          </nav>}
          <div className="avatar">{user.name.slice(0, 2).toUpperCase()}</div>
          <div className="user-copy"><strong>{user.name}</strong><span>{user.role.toLowerCase()}</span></div>
          <button className="icon-button" onClick={logout} aria-label="Log out"><LogOut size={18} /></button>
        </div>
      </header>

      {workspace === "leadership" && user.role === "LEADER"
        ? <LeadershipDashboard ideas={ideas} onIdeasChanged={loadIdeas} />
        : <>
      <section className="hero">
        <div>
          <span className="eyebrow"><Sparkles size={14} /> Company ideas hub</span>
          <h1>Great ideas deserve<br />a place to <em>grow.</em></h1>
          <p>Share what you&apos;re thinking, rally your teammates, and help shape what we build next.</p>
        </div>
        <button className="primary large" onClick={() => setShowForm(true)}><Plus size={20} />Pitch an idea</button>
      </section>

      <section className="content">
        <div className="toolbar">
          <div>
            <h2>Ideas from the team</h2>
            <p>{ideas.length} proposals and counting</p>
          </div>
          <label className="search"><Search size={18} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search ideas..." /></label>
        </div>
        <div className="filters">
          {categories.map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => setCategory(item)}>{item}</button>)}
        </div>
        <div className="idea-grid">
          {filteredIdeas.map((idea) => <IdeaCard key={idea.id} idea={idea} onVote={vote} onComment={comment} />)}
          {!filteredIdeas.length && <div className="empty"><Lightbulb size={34} /><h3>No ideas found</h3><p>Try another search, or pitch the first one.</p></div>}
        </div>
      </section>
      </>}

      {showForm && <IdeaForm
        loading={loading}
        onClose={() => setShowForm(false)}
        onSubmit={async (data) => {
          setLoading(true);
          try {
            const response = await fetch("/api/ideas", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(data)
            });
            if (response.ok) {
              setShowForm(false);
              setNotice("Idea submitted successfully.");
              await loadIdeas();
            } else {
              const result = await response.json().catch(() => ({}));
              setNotice(result.error || "Could not submit the idea.");
            }
          } catch {
            setNotice("Network error while submitting the idea.");
          } finally {
            setLoading(false);
          }
        }}
      />}
    </main>
  );
}

const pipeline: { status: IdeaStatus; label: string; icon: React.ReactNode }[] = [
  { status: "SUBMITTED", label: "Submitted", icon: <Lightbulb size={15} /> },
  { status: "REVIEWING", label: "Reviewing", icon: <Eye size={15} /> },
  { status: "APPROVED", label: "Approved", icon: <CheckCircle2 size={15} /> },
  { status: "FUNDING", label: "Funding", icon: <CircleDollarSign size={15} /> },
  { status: "ARCHIVED", label: "Archived", icon: <FolderArchive size={15} /> }
];

function LeadershipDashboard({ ideas, onIdeasChanged }: { ideas: Idea[]; onIdeasChanged: () => Promise<void> }) {
  const [insights, setInsights] = useState<LeadershipInsights | null>(null);
  const [aiInsights, setAiInsights] = useState<AIInsight[]>([]);
  const [statusFilter, setStatusFilter] = useState<IdeaStatus | "ALL">("ALL");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [error, setError] = useState("");

  const loadInsights = async () => {
    const response = await fetch("/api/admin/insights");
    if (response.ok) setInsights((await response.json()).insights);
  };

  const loadAIInsights = async () => {
    const response = await fetch("/api/admin/ai-insights");
    if (response.ok) setAiInsights((await response.json()).insights);
  };

  const generateAIInsights = async () => {
    setGeneratingAI(true);
    setError("");
    try {
      const response = await fetch("/api/admin/ai-insights", { method: "POST" });
      if (response.ok) setAiInsights((await response.json()).insights);
      else setError("Could not generate portfolio insights.");
    } catch {
      setError("Network error while generating portfolio insights.");
    } finally {
      setGeneratingAI(false);
    }
  };

  useEffect(() => { loadInsights(); loadAIInsights(); }, []);

  const updateStatus = async (ideaId: number, status: IdeaStatus) => {
    setUpdatingId(ideaId);
    setError("");
    try {
      const response = await fetch(`/api/admin/ideas/${ideaId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status })
      });
      if (response.ok) await Promise.all([onIdeasChanged(), loadInsights()]);
      else setError("Could not update the idea status.");
    } catch {
      setError("Network error while updating the idea status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const countFor = (status: IdeaStatus) =>
    insights?.statusCounts.find((item) => item.status === status)?.count || 0;
  const visibleIdeas = statusFilter === "ALL"
    ? ideas
    : ideas.filter((idea) => idea.status === statusFilter);
  const themeClusters = Object.entries(aiInsights.reduce<Record<string, AIInsight[]>>((groups, insight) => {
    (groups[insight.theme] ||= []).push(insight);
    return groups;
  }, {})).sort((a, b) => b[1].length - a[1].length);

  return (
    <section className="admin-shell">
      <div className="admin-heading">
        <div><span className="eyebrow"><BarChart3 size={14} /> Leadership workspace</span><h1>Idea portfolio</h1><p>Evaluate momentum, move proposals forward, and spot where interest is growing.</p></div>
        <div className="live-indicator"><span /> Live portfolio data</div>
      </div>
      {error && <div className="admin-error" role="alert">{error}<button onClick={() => setError("")}><X size={14} /></button></div>}

      <div className="summary-grid">
        <MetricCard label="Total ideas" value={insights?.totals.ideas || 0} icon={<Lightbulb />} />
        <MetricCard label="Employee votes" value={insights?.totals.votes || 0} icon={<ArrowUp />} />
        <MetricCard label="Comments" value={insights?.totals.comments || 0} icon={<MessageCircle />} />
        <MetricCard label="Requested budget" value={`$${Number(insights?.totals.requested_budget || 0).toLocaleString()}`} icon={<Wallet />} />
      </div>

      <div className="insight-grid">
        <div className="admin-panel pipeline-panel">
          <div className="panel-title"><div><h2>Lifecycle pipeline</h2><p>Select a stage to filter the portfolio.</p></div></div>
          <div className="pipeline">
            {pipeline.map((stage, index) => <div key={stage.status} className="pipeline-wrap">
              <button className={`pipeline-stage ${statusFilter === stage.status ? "selected" : ""}`} onClick={() => setStatusFilter(statusFilter === stage.status ? "ALL" : stage.status)}>
                <span className={`stage-icon ${stage.status.toLowerCase()}`}>{stage.icon}</span>
                <strong>{countFor(stage.status)}</strong><small>{stage.label}</small>
              </button>
              {index < pipeline.length - 1 && <ArrowRight className="pipeline-arrow" size={16} />}
            </div>)}
          </div>
        </div>

        <div className="admin-panel trends-panel">
          <div className="panel-title"><div><h2>High-interest areas</h2><p>Weighted by ideas, votes, and discussion.</p></div><TrendingUp size={20} /></div>
          <div className="trend-list">
            {insights?.trendingCategories.map((area, index) => {
              const max = insights.trendingCategories[0]?.interest_score || 1;
              return <div className="trend-row" key={area.category}>
                <span className="trend-rank">{index + 1}</span>
                <div><div className="trend-copy"><strong>{area.category}</strong><span>{area.votes} votes · {area.comments} comments</span></div><div className="trend-track"><i style={{ width: `${Math.max(8, area.interest_score / max * 100)}%` }} /></div></div>
              </div>;
            })}
            {!insights?.trendingCategories.length && <p className="muted">Engagement trends will appear as employees interact.</p>}
          </div>
        </div>
      </div>

      <div className="ai-section">
        <div className="ai-heading">
          <div>
            <span className="eyebrow"><Sparkles size={14} /> AI portfolio intelligence</span>
            <h2>Strategic recommendations</h2>
            <p>Feasibility, return potential, themes, and suggested delivery resources based on the full idea and engagement context.</p>
          </div>
          <button className="primary ai-generate" onClick={generateAIInsights} disabled={generatingAI}>
            <RefreshCw size={16} className={generatingAI ? "spinning" : ""} />
            {generatingAI ? "Analyzing portfolio..." : aiInsights.length ? "Refresh analysis" : "Generate insights"}
          </button>
        </div>

        {aiInsights.length ? <div className="ai-ranking">
          <div className="theme-clusters">
            <div className="cluster-intro"><strong>Theme clusters</strong><span>Similar proposals grouped into innovation areas</span></div>
            {themeClusters.map(([theme, items]) => <div className="cluster" key={theme}><Sparkles size={13} /><div><strong>{theme}</strong><span>{items.length} idea{items.length === 1 ? "" : "s"} · avg {Math.round(items.reduce((sum, item) => sum + item.overall_score, 0) / items.length)} score</span></div></div>)}
          </div>
          {aiInsights.map((insight, index) => <article className="ai-card" key={insight.idea_id}>
            <div className="ai-card-head">
              <span className="rank-number">#{index + 1}</span>
              <div className="ai-title"><span>{insight.theme}</span><h3>{insight.title}</h3></div>
              <div className="overall-score"><strong>{insight.overall_score}</strong><small>Overall</small></div>
            </div>
            <div className="score-pair">
              <Score label="Feasibility" value={insight.feasibility_score} />
              <Score label="ROI potential" value={insight.roi_score} />
            </div>
            <p className="ai-rationale">{insight.rationale}</p>
            <div className="resource-grid">
              <div><strong><Wrench size={14} /> Skills needed</strong><div className="resource-tags">{insight.recommended_skills.map((skill) => <span key={skill}>{skill}</span>)}</div></div>
              <div><strong><Users size={14} /> Recommended teams</strong><div className="resource-tags teams">{insight.recommended_teams.map((team) => <span key={team}>{team}</span>)}</div></div>
            </div>
            <div className="risk-line"><Target size={14} /><span>{insight.risks[0]}</span></div>
            <div className="ai-source">{insight.provider === "groq" ? "Groq AI analysis" : insight.provider === "openai" ? "OpenAI analysis" : "Local scoring mode"} · {new Date(insight.generated_at + "Z").toLocaleString()}</div>
          </article>)}
        </div> : <div className="ai-empty">
          <span><Sparkles size={24} /></span>
          <div><h3>Turn portfolio data into a decision brief</h3><p>Analyze ideas, employee feedback, budgets, and backing activity to rank the strongest opportunities.</p></div>
          <button className="secondary" onClick={generateAIInsights} disabled={generatingAI}>Run first analysis</button>
        </div>}
      </div>

      <div className="portfolio-heading">
        <div><h2>{statusFilter === "ALL" ? "All submitted ideas" : pipeline.find((item) => item.status === statusFilter)?.label}</h2><p>{visibleIdeas.length} ideas in this view</p></div>
        {statusFilter !== "ALL" && <button className="secondary" onClick={() => setStatusFilter("ALL")}>Clear filter</button>}
      </div>
      <div className="admin-idea-list">
        {visibleIdeas.map((idea) => <article className="admin-idea" key={idea.id}>
          <div className="admin-idea-main">
            <div className="admin-idea-top"><span className={`status-badge ${idea.status.toLowerCase()}`}>{idea.status.replace("_", " ")}</span><span className={`priority ${idea.priority.toLowerCase()}`}>{idea.priority}</span></div>
            <h3>{idea.title}</h3>
            <p>{idea.description}</p>
            <div className="admin-meta"><span>{idea.category}</span><span>by {idea.author_name}</span><span>${Number(idea.estimated_budget).toLocaleString()}</span><span>{idea.required_team_size} people</span></div>
          </div>
          <div className="admin-engagement">
            <div><strong>{idea.vote_count}</strong><span><ArrowUp size={14} /> Votes</span></div>
            <div><strong>{idea.comments.length}</strong><span><MessageCircle size={14} /> Comments</span></div>
          </div>
          <label className="status-control">Move to
            <select value={idea.status} disabled={updatingId === idea.id} onChange={(event) => updateStatus(idea.id, event.target.value as IdeaStatus)}>
              {pipeline.map((stage) => <option value={stage.status} key={stage.status}>{stage.label}</option>)}
            </select>
          </label>
        </article>)}
        {!visibleIdeas.length && <div className="empty"><FolderArchive size={32} /><h3>No ideas in this stage</h3></div>}
      </div>
    </section>
  );
}

function MetricCard({ label, value, icon }: { label: string; value: string | number; icon: React.ReactNode }) {
  return <div className="metric-card"><span>{icon}</span><div><strong>{value}</strong><small>{label}</small></div></div>;
}

function Score({ label, value }: { label: string; value: number }) {
  return <div className="score"><div><span>{label}</span><strong>{value}/100</strong></div><div className="score-track"><i style={{ width: `${value}%` }} /></div></div>;
}

function Auth({ onAuthenticated }: { onAuthenticated: (user: User) => void }) {
  const [registering, setRegistering] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true); setError("");
    try {
      const form = new FormData(event.currentTarget);
      const response = await fetch(`/api/auth/${registering ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(form))
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) setError(data.error || "Authentication failed.");
      else onAuthenticated(data.user);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-art">
        <a className="brand light"><span className="logo"><Lightbulb size={20} /></span>Sparkboard</a>
        <div>
          <span className="eyebrow dark"><Sparkles size={14} /> Ideas become impact</span>
          <h1>Build the future,<br /><em>together.</em></h1>
          <p>A shared space for bold thinking, useful feedback, and ideas worth backing.</p>
        </div>
        <div className="quote">“Innovation is seeing what everybody has seen and thinking what nobody has thought.”</div>
      </div>
      <div className="auth-panel">
        <form className="auth-form" onSubmit={submit}>
          <span className="mobile-brand"><Lightbulb size={20} /> Sparkboard</span>
          <h2>{registering ? "Join your team" : "Welcome back"}</h2>
          <p>{registering ? "Create an account to start sharing ideas." : "Sign in to continue to Sparkboard."}</p>
          {error && <div className="error">{error}</div>}
          {registering && <label>Full name<input name="name" placeholder="Ada Lovelace" required /></label>}
          <label>Work email<input name="email" type="email" placeholder="you@company.com" required /></label>
          <label>Password<input name="password" type="password" placeholder="At least 8 characters" minLength={8} required /></label>
          <button className="primary" disabled={loading}>{loading ? "Please wait..." : registering ? "Create account" : "Sign in"}</button>
          <p className="switch">{registering ? "Already have an account?" : "New to Sparkboard?"} <button type="button" onClick={() => { setRegistering(!registering); setError(""); }}>{registering ? "Sign in" : "Create account"}</button></p>
        </form>
      </div>
    </div>
  );
}

function IdeaCard({ idea, onVote, onComment }: { idea: Idea; onVote: (id: number) => void; onComment: (id: number, text: string) => Promise<boolean> }) {
  const [expanded, setExpanded] = useState(false);
  const [comment, setComment] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  return (
    <article className="idea-card">
      <div className="card-top">
        <div className={`priority ${idea.priority.toLowerCase()}`}>{idea.priority}</div>
        <span className="date">{new Date(idea.submitted_at + "Z").toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>
      </div>
      <span className="category">{idea.category}</span>
      <h3>{idea.title}</h3>
      <p className="description">{idea.description}</p>
      <div className="tags">{idea.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
      <div className="metrics">
        <span><Wallet size={16} />${Number(idea.estimated_budget).toLocaleString()}</span>
        <span><Users size={16} />{idea.required_team_size} people</span>
      </div>
      <div className="impact"><strong>Expected impact</strong><p>{idea.expected_impact}</p></div>
      {idea.attachment && <a className="attachment" href={idea.attachment.file_url} target="_blank" rel="noopener noreferrer"><Paperclip size={14} />{idea.attachment.file_name}</a>}
      <div className="card-footer">
        <div className="author"><span>{idea.author_name.slice(0, 2).toUpperCase()}</span><div><small>Proposed by</small><strong>{idea.author_name}</strong></div></div>
        <div className="engagement">
          <button className={idea.has_voted ? "voted" : ""} onClick={() => onVote(idea.id)}><ArrowUp size={17} />{idea.vote_count}</button>
          <button onClick={() => setExpanded(!expanded)}><MessageCircle size={17} />{idea.comments.length}</button>
        </div>
      </div>
      {expanded && <div className="comments">
        {idea.comments.map((item) => <div className="comment" key={item.id}><strong>{item.author_name}</strong><p>{item.content}</p></div>)}
        <form onSubmit={async (e) => {
          e.preventDefault();
          if (!comment.trim() || submittingComment) return;
          setSubmittingComment(true);
          const saved = await onComment(idea.id, comment);
          if (saved) setComment("");
          setSubmittingComment(false);
        }}>
          <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add thoughtful feedback..." maxLength={1000} disabled={submittingComment} />
          <button aria-label="Send comment" disabled={submittingComment}><Send size={16} /></button>
        </form>
      </div>}
    </article>
  );
}

function IdeaForm({ onClose, onSubmit, loading }: { onClose: () => void; onSubmit: (data: object) => void; loading: boolean }) {
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit({ ...values, tags: String(values.tags || "").split(",").map((tag) => tag.trim()).filter(Boolean) });
  };
  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form className="idea-form" onSubmit={submit}>
        <div className="modal-title"><div><span className="eyebrow"><Sparkles size={14} /> New proposal</span><h2>Pitch your idea</h2><p>Give your teammates enough context to understand and support it.</p></div><button type="button" className="icon-button" onClick={onClose}><X /></button></div>
        <div className="form-grid">
          <label className="wide">Idea title<input name="title" placeholder="Give your idea a memorable name" maxLength={120} required /></label>
          <label className="wide">Short pitch<textarea name="description" placeholder="What is the idea and what problem does it solve?" maxLength={1500} required /></label>
          <label>Estimated budget ($)<input name="estimatedBudget" type="number" min="0" placeholder="25000" required /></label>
          <label>Required team size<input name="requiredTeamSize" type="number" min="1" max="1000" placeholder="4" required /></label>
          <label>Category<select name="category" required><option value="">Select one</option><option>Product</option><option>Technology</option><option>Operations</option><option>Culture</option><option>Sustainability</option><option>Customer Experience</option></select></label>
          <label>Priority<select name="priority" defaultValue="MEDIUM"><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option></select></label>
          <label className="wide">Expected impact<textarea name="expectedImpact" placeholder="What benefits or outcomes do you expect?" maxLength={1000} required /></label>
          <label className="wide">Tags <small>(comma separated)</small><input name="tags" placeholder="automation, efficiency, customer" /></label>
          <label>Attachment name <small>(optional)</small><input name="attachmentName" placeholder="Research brief" /></label>
          <label>Attachment URL <small>(optional)</small><input name="attachmentUrl" type="url" placeholder="https://..." /></label>
        </div>
        <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button className="primary" disabled={loading}>{loading ? "Submitting..." : "Submit idea"}<Send size={16} /></button></div>
      </form>
    </div>
  );
}
