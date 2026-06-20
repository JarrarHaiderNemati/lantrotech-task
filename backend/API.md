# API Reference

## Authentication

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `GET /api/auth/me`

## Employee ideas

- `GET /api/ideas`
- `POST /api/ideas`
- `POST /api/ideas/:id/vote`
- `POST /api/ideas/:id/comments`

## Leadership

- `GET /api/admin/insights`
- `PATCH /api/admin/ideas/:id/status`
- `GET /api/admin/ai-insights`
- `POST /api/admin/ai-insights`

Leadership endpoints return `403` for employee accounts. Invalid input returns `400`,
missing records return `404`, and unauthenticated idea requests return `401`.
