import Database from "better-sqlite3";

const baseUrl = process.env.TEST_BASE_URL || "http://localhost:3000";
const runId = Date.now();
const email = `regression-${runId}@example.com`;
const password = "Regression123!";
let employeeCookie = "";
let leaderCookie = "";
let ideaId;
const results = [];

function record(name, passed, detail = "") {
  results.push({ name, passed, detail });
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(path, options = {}, cookie = "") {
  const headers = { ...(options.headers || {}) };
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${baseUrl}${path}`, { ...options, headers });
  const text = await response.text();
  let body;
  try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { response, body, cookie: response.headers.get("set-cookie") || "" };
}

async function check(name, callback) {
  try {
    const detail = await callback();
    record(name, true, detail || "");
  } catch (error) {
    record(name, false, error instanceof Error ? error.message : String(error));
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

await check("Unauthenticated ideas are blocked", async () => {
  const { response } = await request("/api/ideas");
  expect(response.status === 401, `expected 401, got ${response.status}`);
});

await check("Weak registration is rejected", async () => {
  const { response } = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Test", email, password: "short" })
  });
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Malformed registration JSON is rejected", async () => {
  const { response } = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{broken"
  });
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Employee registration and secure session", async () => {
  const result = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Regression Employee", email, password })
  });
  expect(result.response.status === 201, `expected 201, got ${result.response.status}`);
  expect(result.body.user.role === "EMPLOYEE", "public signup did not create EMPLOYEE");
  expect(result.cookie.includes("HttpOnly"), "session cookie is not HttpOnly");
  employeeCookie = result.cookie.split(";")[0];
});

await check("Duplicate email is rejected", async () => {
  const { response } = await request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Duplicate", email, password })
  });
  expect(response.status === 409, `expected 409, got ${response.status}`);
});

await check("Current-user endpoint returns session", async () => {
  const { response, body } = await request("/api/auth/me", {}, employeeCookie);
  expect(response.status === 200 && body.user.email === email, "session user mismatch");
});

await check("Wrong password is rejected", async () => {
  const { response } = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password: "wrong-password" })
  });
  expect(response.status === 401, `expected 401, got ${response.status}`);
});

await check("Malformed login JSON is rejected", async () => {
  const { response } = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{broken"
  });
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Invalid idea is rejected", async () => {
  const { response } = await request("/api/ideas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: "", estimatedBudget: -1 })
  }, employeeCookie);
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Missing numeric idea fields are rejected", async () => {
  const { response } = await request("/api/ideas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Missing numbers",
      description: "A complete description",
      expectedImpact: "A measurable impact",
      category: "Product",
      tags: [],
      priority: "MEDIUM"
    })
  }, employeeCookie);
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Unsafe attachment URL is rejected", async () => {
  const { response } = await request("/api/ideas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: "Unsafe attachment",
      description: "A complete description",
      estimatedBudget: 1000,
      requiredTeamSize: 2,
      expectedImpact: "A measurable impact",
      category: "Product",
      tags: [],
      priority: "MEDIUM",
      attachmentUrl: "javascript:alert(1)"
    })
  }, employeeCookie);
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Idea with tags and attachment is created", async () => {
  const { response, body } = await request("/api/ideas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: `Regression idea ${runId}`,
      description: "Automate customer support triage with a small internal workflow.",
      estimatedBudget: 15000,
      requiredTeamSize: 3,
      expectedImpact: "Reduce response time by 25 percent and improve service quality.",
      category: "Customer Experience",
      tags: ["automation", "support", "automation"],
      priority: "HIGH",
      attachmentName: "Research brief",
      attachmentUrl: "https://example.com/research.pdf"
    })
  }, employeeCookie);
  expect(response.status === 201, `expected 201, got ${response.status}`);
  ideaId = body.id;
});

await check("Idea feed returns correct relationships", async () => {
  const { response, body } = await request("/api/ideas", {}, employeeCookie);
  const idea = body.ideas.find((item) => item.id === ideaId);
  expect(response.status === 200 && idea, "created idea missing");
  expect(idea.tags.length === 2, `expected 2 unique tags, got ${idea.tags.length}`);
  expect(idea.attachment?.file_url === "https://example.com/research.pdf", "attachment missing");
});

await check("Vote can be added", async () => {
  const { response, body } = await request(`/api/ideas/${ideaId}/vote`, { method: "POST" }, employeeCookie);
  expect(response.status === 200 && body.voted === true, "vote was not added");
});

await check("Duplicate vote toggles off", async () => {
  const { response, body } = await request(`/api/ideas/${ideaId}/vote`, { method: "POST" }, employeeCookie);
  expect(response.status === 200 && body.voted === false, "vote was not removed");
});

await check("Comment is saved under correct idea", async () => {
  const content = `Regression comment ${runId}`;
  const { response, body } = await request(`/api/ideas/${ideaId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content })
  }, employeeCookie);
  expect(response.status === 201 && body.comment.content === content, "comment response mismatch");
  const feed = await request("/api/ideas", {}, employeeCookie);
  const idea = feed.body.ideas.find((item) => item.id === ideaId);
  expect(idea.comments.some((comment) => comment.content === content), "comment attached to wrong idea");
});

await check("Empty comment is rejected", async () => {
  const { response } = await request(`/api/ideas/${ideaId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: "  " })
  }, employeeCookie);
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Malformed comment JSON is rejected", async () => {
  const { response } = await request(`/api/ideas/${ideaId}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{broken"
  }, employeeCookie);
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Missing idea comment returns 404", async () => {
  const { response } = await request("/api/ideas/999999/comments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: "Should not save" })
  }, employeeCookie);
  expect(response.status === 404, `expected 404, got ${response.status}`);
});

await check("Missing idea vote returns 404", async () => {
  const { response } = await request("/api/ideas/999999/vote", { method: "POST" }, employeeCookie);
  expect(response.status === 404, `expected 404, got ${response.status}`);
});

await check("Employee cannot access leadership analytics", async () => {
  const { response } = await request("/api/admin/insights", {}, employeeCookie);
  expect(response.status === 403, `expected 403, got ${response.status}`);
});

await check("Employee cannot change lifecycle", async () => {
  const { response } = await request(`/api/admin/ideas/${ideaId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "APPROVED" })
  }, employeeCookie);
  expect(response.status === 403, `expected 403, got ${response.status}`);
});

await check("Leadership login succeeds", async () => {
  const result = await request("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "leader@sparkboard.local", password: "Leadership123!" })
  });
  expect(result.response.status === 200 && result.body.user.role === "LEADER", "leader login failed");
  leaderCookie = result.cookie.split(";")[0];
});

await check("Leadership analytics include portfolio totals", async () => {
  const { response, body } = await request("/api/admin/insights", {}, leaderCookie);
  expect(response.status === 200, `expected 200, got ${response.status}`);
  expect(body.insights.totals.ideas >= 1, "idea total missing");
  expect(Array.isArray(body.insights.trendingCategories), "trending categories missing");
});

await check("Lifecycle update and audit history work", async () => {
  const { response, body } = await request(`/api/admin/ideas/${ideaId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "REVIEWING" })
  }, leaderCookie);
  expect(response.status === 200 && body.status === "REVIEWING", "status update failed");
  const db = new Database("data/ideas.db", { readonly: true });
  const history = db.prepare("SELECT * FROM idea_status_history WHERE idea_id = ? AND to_status = 'REVIEWING'").get(ideaId);
  db.close();
  expect(Boolean(history), "audit history missing");
});

await check("Invalid lifecycle status is rejected", async () => {
  const { response } = await request(`/api/admin/ideas/${ideaId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "MAGIC" })
  }, leaderCookie);
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Malformed lifecycle JSON is rejected", async () => {
  const { response } = await request(`/api/admin/ideas/${ideaId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: "{broken"
  }, leaderCookie);
  expect(response.status === 400, `expected 400, got ${response.status}`);
});

await check("Missing lifecycle idea returns 404", async () => {
  const { response } = await request("/api/admin/ideas/999999/status", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "REVIEWING" })
  }, leaderCookie);
  expect(response.status === 404, `expected 404, got ${response.status}`);
});

await check("Employee cannot generate AI insights", async () => {
  const { response } = await request("/api/admin/ai-insights", { method: "POST" }, employeeCookie);
  expect(response.status === 403, `expected 403, got ${response.status}`);
});

await check("Leadership AI analysis returns complete scoring", async () => {
  const { response, body } = await request("/api/admin/ai-insights", { method: "POST" }, leaderCookie);
  expect(response.status === 200, `expected 200, got ${response.status}`);
  const insight = body.insights.find((item) => item.idea_id === ideaId);
  expect(insight, "test idea insight missing");
  expect(Number.isInteger(insight.feasibility_score), "feasibility score missing");
  expect(Number.isInteger(insight.roi_score), "ROI score missing");
  expect(insight.recommended_skills.length > 0, "skills missing");
  expect(insight.recommended_teams.length > 0, "teams missing");
});

await check("Archived ideas disappear from cached AI results", async () => {
  await request(`/api/admin/ideas/${ideaId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status: "ARCHIVED" })
  }, leaderCookie);
  const { response, body } = await request("/api/admin/ai-insights", {}, leaderCookie);
  expect(response.status === 200, `expected 200, got ${response.status}`);
  expect(!body.insights.some((item) => item.idea_id === ideaId), "archived idea remained in AI results");
});

await check("Logout clears authentication", async () => {
  const result = await request("/api/auth/logout", { method: "POST" }, employeeCookie);
  expect(result.response.status === 200, "logout failed");
  const cleared = result.cookie.split(";")[0];
  const me = await request("/api/auth/me", {}, cleared);
  expect(me.body.user === null, "session remained active after logout");
});

const db = new Database("data/ideas.db");
db.pragma("foreign_keys = ON");
db.prepare("DELETE FROM users WHERE email = ?").run(email);
db.close();

const failed = results.filter((result) => !result.passed);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length) process.exitCode = 1;
