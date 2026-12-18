## Objective (what and why, in 3-5 lines; who uses it)
Build an "ask questions about my documents" project called knowledge-hub. The interface is simple: a section to upload files and, later, chat with them, getting answers that cite where the information came from.
v0 covers only accounts and file management (upload, list, delete); the chat comes later.

## Acceptance criteria (bullets a tests could check)
- I can sign up
- I can log in
- I can log out
- I can upload a file (`.pdf`, `.txt`, `.md`, max 10 MB; anything else is rejected with 400/413)
- I can see a list of my files
- I can delete one of my files (DB row and file on disk are both removed)
- A user only sees their own files
- Files are stored locally (`./storage`), no services like S3

## Out of scope
- No AI yet (no ai-service, no pgvector usage)
- No Docker for the apps: Docker is used **only** to run PostgreSQL
- No Kubernetes / Helm
- No browser E2E (no Playwright yet)
- No file sharing behaviour (`shared` column exists but is unused)

## Design notes (data model, endpoints, trade-offs you already decided)

### Structure
pnpm workspace (`apps/*`), every package lives under `apps/`:

| Package | Path | Role | Depends on |
|---|---|---|---|
| `@knowledge-hub/web` | `apps/web` | Front: React 19 + React Router (Vite) | `utils` |
| `@knowledge-hub/api` | `apps/api` | Back: NestJS 11 REST API | `db`, `utils` |
| `@knowledge-hub/db` | `apps/db` | `docker-compose.yml`, SQL migrations, migration runner, `pg` pool + typed `query()` helper | `utils` |
| `@knowledge-hub/utils` | `apps/utils` | Shared, framework-free TS: API response types (`UserDto`, `DocumentDto`), upload limits (allowed types, 10 MB), small pure helpers | — |

Rules:
- `utils` has no runtime dependencies and no Node-only APIs (it is imported by the browser).
- `web` never imports `db` or `api`; it talks to the API over HTTP only.
- Only `db` talks to PostgreSQL; `api` uses its `query()` helper (parametrized SQL only).

### Data model (first migration, plain SQL, no ORM)
- **users**
  - id uuid pk
  - name text
  - email citext unique
  - nickname text
  - password_hash text — `node:crypto` scrypt with per-user salt, no external lib
  - created_at timestamptz
- **sessions**
  - id uuid pk
  - user_id uuid fk → users (on delete cascade)
  - token_hash text unique — SHA-256 of the random token; raw token only lives in the cookie
  - status text check in (`active`, `revoked`)
  - expires_at timestamptz
  - created_at timestamptz
- **documents**
  - id uuid pk
  - owner_id uuid fk → users
  - reference text — relative path on disk: `storage/<userId>/<uuid>.<ext>`
  - original_name text
  - mime_type text
  - size_bytes int
  - shared boolean default false
  - created_at timestamptz

Migrations: numbered `.sql` files in `apps/db/migrations` + small runner (`pnpm --filter @knowledge-hub/db migrate`) that records applied ones. Applied migrations are never edited.

### Sessions
- Login creates a random 32-byte token, sent as an `httpOnly`, `SameSite=Lax` cookie.
- `SessionGuard` looks up `token_hash`, requires `status = 'active'` and `expires_at > now()`.
- Logout sets `status = 'revoked'` and clears the cookie.

### Endpoints
| Method | Path | Notes |
|---|---|---|
| POST | `/auth/signup` | body: name, email, nickname, password → 201, never returns the hash |
| POST | `/auth/login` | body: email, password → sets session cookie |
| POST | `/auth/logout` | revokes session |
| GET | `/auth/me` | current user, used by the web app to check login state |
| POST | `/files` | multipart upload (Multer disk storage) |
| GET | `/files` | lists the current session user's files |
| DELETE | `/files/:id` | owner only; deletes row, then unlinks file |

All `/files` routes are behind `SessionGuard`. SQL is parametrized only (`$1`, `$2`, …).

### Validation
class-validator + class-transformer only (no Zod). DTO classes with decorators, validated by a global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`); DTOs live next to each module.

### Infrastructure
`apps/db/docker-compose.yml` with a single `postgres:17` service (named volume, port 5432). Apps run locally with Node 24. Connection via `DATABASE_URL` in `.env` (gitignored; `.env.example` committed).

### Dependencies
- **apps/api**: `@nestjs/common`, `@nestjs/core`, `@nestjs/platform-express`, `reflect-metadata`, `rxjs`, `class-validator`, `class-transformer`, `cookie-parser`, `multer`, `@knowledge-hub/db`, `@knowledge-hub/utils`
  - dev: `@nestjs/cli`, `@nestjs/testing`, `jest`, `ts-jest`, `supertest`, `@types/cookie-parser`, `@types/multer`, `@types/supertest`, `@types/jest`
- **apps/web**: `react`, `react-dom`, `react-router`, `@knowledge-hub/utils`
  - dev: `vite`, `@vitejs/plugin-react`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`
- **apps/db**: `pg`, `@knowledge-hub/utils`
  - dev: `@types/pg`, `jest`, `ts-jest`, `@types/jest`
- **apps/utils**: no runtime dependencies
  - dev: `jest`, `ts-jest`, `@types/jest`
- **root (dev)**: `typescript`, `eslint`, `typescript-eslint`, `prettier`

### Trade-offs
- Security is minimal for v0: no rate limiting, no CSRF token (mitigated slightly by `SameSite=Lax`).
- No strict file maintenance (no orphan cleanup, no virus scanning).
- `./storage` is gitignored and never served statically; downloads are out of scope.

## Risks / human gates (auth, data access, cost, security)
- Data is only accessible with an active session.
- Auth can be brute forced: no rate limiting, no external libraries, no JWT. `TODO` left at the login handler.
- Auth changes, new dependencies and migrations require approval (see CLAUDE.md).

## Test plan
- **API E2E (Supertest against a real test DB, `pnpm run test:e2e`)**
  - Flow 1: sign up → log in → upload 2 files → delete 1 file → list files (1 left) → log out → `/files` returns 401
  - Flow 2: second user signs up → logs in → lists files (empty)
  - Rejections: wrong file type, oversized file, deleting another user's file → 404
- **API unit/component (Jest)**: password hashing, `SessionGuard`, DTO validation, services with mocked repository
- **db (Jest, real test DB)**: migration runner applies in order and skips already-applied files; `query()` helper
- **utils (Jest)**: pure helpers and upload-limit checks
- **UI component (RTL + Vitest)**: signup form, login form, protected route redirect, files list, upload form, delete button

## Phases (one branch each)
1. `chore/monorepo-scaffold` — pnpm workspace with `apps/{web,api,db,utils}`, strict TS, ESLint, Jest/Vitest, `.nvmrc`
2. `feat/utils` — shared types and upload limits
3. `chore/db-docker` — `apps/db/docker-compose.yml` (Postgres 17), `.env.example`
4. `feat/db-migrations` — `pg` pool, `query()` helper, migration runner, initial migration
5. `feat/auth` — signup / login / logout / me, `SessionGuard`
6. `feat/files-api` — upload / list / delete
7. `feat/web-auth` — signup & login pages, auth context, protected routes
8. `feat/web-files` — files page (upload, list, delete, logout)
9. `test/api-e2e` — both E2E flows
