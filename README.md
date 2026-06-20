# Sparkboard Submission

This submission contains the requested two top-level modules:

```text
submission/
├── frontend/
└── backend/
```

## Architecture note

The application uses **Next.js**, which is a full-stack React framework. The runnable
application is in `frontend/`; its Node.js backend is implemented as Next.js route
handlers under `frontend/app/api/`.

The `backend/` folder documents the API, database schema, authentication model, and the
location of each backend module. It is intentionally not a duplicate server process:
maintaining two backend implementations would create conflicting business logic.

## Run

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:3000`.

A sanitized SQLite database with fictional demo users, ideas, votes, comments, and
pipeline stages is included. Run `npm run seed:admin` only if you want to reset the
leadership account credentials.

Leadership demo credentials:

```text
Email: leader@sparkboard.local
Password: Leadership123!
```

Optional Groq AI configuration:

```text
GROQ_API_KEY=your-key
GROQ_MODEL=openai/gpt-oss-20b
```

Without a Groq key, the AI module automatically uses deterministic local analysis.

## Verification

```bash
npm run build
# In another terminal, while npm run dev is running:
npm run test:regression
```

The regression suite covers authentication, RBAC, ideas, tags, attachments, voting,
comments, pipeline changes, analytics, AI insights, validation, and logout.
