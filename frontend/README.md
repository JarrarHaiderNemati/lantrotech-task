# Sparkboard Frontend + Next.js Backend

A compact full-stack employee idea platform built for an interview exercise.

The React UI and Node.js API are packaged together using Next.js. See
`../backend/README.md` for the backend architecture and API source map.

## Stack

- Next.js (React UI + Node.js route handlers)
- SQLite with `better-sqlite3`
- JWT authentication stored in an HTTP-only cookie
- TypeScript

## Run locally

```bash
cp .env.example .env
npm install
npm run seed:admin
npm run dev
```

Open `http://localhost:3000`, create an account, and submit an idea.

The submission includes a sanitized demo database in `data/ideas.db` so the employee
feed, leadership pipeline, engagement analytics, and AI analysis can be demonstrated
immediately.

Development leadership login:

```text
Email: leader@sparkboard.local
Password: Leadership123!
```

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` before running `npm run seed:admin` to use
different credentials. Public registration always creates employee accounts; leadership
access can only be assigned through this trusted server-side command or directly by an
authorized database administrator.

## Data model

`votes`, `comments`, `idea_tags`, and `attachments` reference `ideas.id` with foreign keys.
The unique constraint on `(idea_id, user_id)` prevents duplicate votes. Deleting an idea
cascades to its related collaboration data.

Leadership status changes are recorded in `idea_status_history`. Admin APIs re-check the
user's current database role on every request before allowing pipeline changes or access
to portfolio analytics.

## AI insights

The leadership workspace ranks active ideas using descriptions, expected impact, budget,
team size, votes, and comments. Results include feasibility and ROI scores, theme
clusters, recommended skills and teams, and delivery risks.

To use Groq analysis, add these server-side environment variables:

```text
GROQ_API_KEY=your-api-key
GROQ_MODEL=openai/gpt-oss-20b
```

Without an API key, the same workflow uses a deterministic local scoring engine so the
interview demo remains fully functional. Generated results are cached in
`idea_ai_insights`; click **Refresh analysis** when portfolio data changes.

For production, replace SQLite with PostgreSQL, use object storage for uploaded files,
add rate limiting/CSRF protection, and provide `JWT_SECRET` through a secrets manager.
