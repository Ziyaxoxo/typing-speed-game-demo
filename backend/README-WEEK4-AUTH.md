# Week 4 — Auth: Login & Protect

This implementation adds a Supabase-backed REST authentication API alongside the existing Typing Speed Game GraphQL API.

## Setup

1. In `backend/`, run `npm install`.
2. Copy `.env.example` to `.env`.
3. Set `SUPABASE_URL` and `SUPABASE_ANON_KEY` using the project's **Project Settings → API** values. Use the publishable/anon key only. Never expose or commit a service-role key.
4. Keep the existing `DATABASE_URL` and `JWT_SECRET` for the original game backend.
5. Run `npm run dev`.

The API listens on port 4000 by default. Swagger UI: `http://localhost:4000/docs`; OpenAPI JSON: `http://localhost:4000/openapi.json`.

## REST endpoints

| Method | Path | Auth | Success |
|---|---|---|---|
| POST | `/auth/signup` | Public | 201 |
| POST | `/auth/login` | Public | 200 |
| GET | `/public/info` | Public | 200 |
| GET | `/protected/profile` | Bearer JWT | 200 |
| POST | `/auth/logout` | Bearer JWT | 204 |

Missing/invalid request fields return 400; missing, expired, or invalid access tokens return 401.

### Signup

```http
POST /auth/signup
Content-Type: application/json

{"email":"you@example.com","password":"strong-password","username":"player"}
```

### Login

```http
POST /auth/login
Content-Type: application/json

{"email":"you@example.com","password":"strong-password"}
```

The response contains `access_token` and `refresh_token`. Send the access token on protected routes as `Authorization: Bearer <access_token>`.

### Protected profile

```http
GET /protected/profile
Authorization: Bearer <access_token>
```

The shared `authenticateRequest` middleware verifies the token with Supabase Auth's `/auth/v1/user` endpoint.

### Logout

```http
POST /auth/logout
Authorization: Bearer <access_token>
```

Successful logout returns an empty HTTP 204 response. The client should discard its local tokens.

## Existing GraphQL game API

The existing GraphQL endpoint remains at `/graphql`. Its Prisma-backed game accounts and custom JWT flow are unchanged; the new Supabase REST authentication is intentionally separate to avoid breaking existing game functionality.

## Test checklist

- [ ] Configure local Supabase credentials in `.env`.
- [ ] Signup returns 201; verify the user in Supabase Auth.
- [ ] Valid login returns 200 and tokens; invalid login returns 401.
- [ ] `/public/info` returns 200 without a token.
- [ ] `/protected/profile` returns 401 without a token and 200 with a valid token.
- [ ] Logout returns 204; verify the revoked token is rejected.
- [ ] Exercise endpoints in Swagger UI at `/docs`.
- [ ] Confirm `.env` is ignored by Git and is not present in Git history.

**Important:** runtime testing still requires the owner's local Supabase credentials. No credentials are included in this repository.
