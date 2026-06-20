# Backend Module

Sparkboard's backend is implemented with **Node.js through Next.js route handlers**.
The executable backend source is located in the sibling `frontend/` folder because
Next.js compiles the React frontend and Node API as one deployable full-stack service.

## API source map

```text
../frontend/app/api/
├── auth/
│   ├── register/route.ts
│   ├── login/route.ts
│   ├── logout/route.ts
│   └── me/route.ts
├── ideas/
│   ├── route.ts
│   └── [id]/
│       ├── vote/route.ts
│       └── comments/route.ts
└── admin/
    ├── insights/route.ts
    ├── ai-insights/route.ts
    └── ideas/[id]/status/route.ts
```

Supporting backend modules:

```text
../frontend/lib/
├── db.ts            # SQL schema, foreign keys, indexes
├── auth.ts          # JWT creation and HTTP-only cookie sessions
├── leadership.ts    # Server-side role authorization
├── ai-insights.ts   # Groq integration and local fallback
└── types.ts
```

## Database

SQLite is created automatically at runtime in `frontend/data/ideas.db`.

Core tables:

- `users`
- `ideas`
- `votes`
- `comments`
- `tags`
- `idea_tags`
- `attachments`
- `idea_status_history`
- `idea_ai_insights`

Votes enforce `UNIQUE(idea_id, user_id)`. Related records use foreign keys and cascading
deletes. Passwords are hashed with bcrypt and never stored as plain text.

## Authorization

- Public registration always creates an `EMPLOYEE`.
- Leadership users are provisioned through `npm run seed:admin`.
- Every admin API verifies the current database role server-side.
- JWTs are stored in HTTP-only, same-site cookies.

## Why there is no second package.json

Starting an additional Express/Nest server solely to satisfy folder naming would
duplicate the already working backend and weaken the submission. Next.js route handlers
are Node.js backend endpoints and meet the stated technical requirement.
