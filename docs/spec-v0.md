## Objective (what and why, in 3-5 lines; who uses it)
Build an "ask questions about my documents" project called knowledge-hub. The interface is simple: a section to upload files and, later, chat with them, getting answers that cite where the information came from.
v0 covers only accounts and file management (upload, list, delete); the chat comes later.

## Acceptance criteria (bullets a tests could check)
- I can sign up
- I can log in
- I can log out
- I can upload a file (`.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.xml`, max 10 MB; anything else is rejected with 400/413)
- I can see a list of my files
- I can delete one of my files (DB row and file on disk are both removed)
- A user only sees their own files
- Files are stored locally (`./storage`), no services like S3

## Out of scope
- No AI yet (no ai-service; the pgvector extension is enabled but no vector columns or embeddings yet)
- No container for the web app: Docker Compose runs PostgreSQL and the API only; the web app runs locally with Vite (no plain `docker run`)
- No Kubernetes / Helm
- No browser E2E (no Playwright yet)
- No file sharing behaviour (`shared` column exists but is unused)

## Design notes (data model, endpoints, trade-offs you already decided)

### Config enforcements
No comments in the code, enforced by the local ESLint rule `local/no-comments` (`eslint-rules/no-comments.js`).
Tooling directives (`eslint-…`, `@ts-…`, `/** @type … */`, `prettier-ignore`, …) are allowed.
Escape: when a comment is strictly necessary, start it with `keep:` (e.g. `// keep: <reason>`).

### Structure
pnpm workspace (`apps/*`), every package lives under `apps/`:

| Package | Path | Role | Depends on |
|---|---|---|---|
| `@knowledge-hub/web` | `apps/web` | Front: React 19 + React Router (Vite) | `utils` |
| `@knowledge-hub/api` | `apps/api` | Back: NestJS 11 REST API | `db`, `utils` |
| `@knowledge-hub/db` | `apps/db` | Postgres init scripts, SQL migrations, migration runner, `pg` pool + typed `query()` helper | `utils` |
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

Migrations: numbered `.sql` files in `apps/db/migrations` + small runner (`pnpm --filter @knowledge-hub/db migrate`) that records applied ones in a `schema_migrations` table (filename + applied_at), runs each file in its own transaction, and stops on the first failure. Applied migrations are never edited.

#### Migration `0001_init.sql` — users, sessions, documents
```sql
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text        NOT NULL,
  email         citext      NOT NULL UNIQUE,
  nickname      text        NOT NULL,
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text        NOT NULL UNIQUE,
  status     text        NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

CREATE TABLE documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id      uuid        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reference     text        NOT NULL UNIQUE,
  original_name text        NOT NULL,
  mime_type     text        NOT NULL,
  size_bytes    integer     NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  shared        boolean     NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_owner_id_idx ON documents (owner_id);
```
- `gen_random_uuid()` is built into PostgreSQL 13+, so no `pgcrypto` / `uuid-ossp` needed.
- `vector` is **not** created here: the compose init script enables it (see Infrastructure). Later AI migrations can rely on it.
- Down migrations are out of scope for v0; `db:reset` rebuilds from scratch.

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
| GET | `/health` | no auth; 200 when the DB answers, used by the Compose healthcheck |
| POST | `/files` | multipart upload (Multer disk storage) |
| GET | `/files` | lists the current session user's files |
| DELETE | `/files/:id` | owner only; deletes row, then unlinks file |

All `/files` routes are behind `SessionGuard`. SQL is parametrized only (`$1`, `$2`, …).

### Validation
class-validator + class-transformer only (no Zod). DTO classes with decorators, validated by a global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`); DTOs live next to each module.

### Shared contracts (`@knowledge-hub/utils`)
- **Upload limits**: allowed extensions `.pdf`, `.txt`, `.md`, `.csv`, `.json`, `.xml`, matched case-insensitively on the last extension (`REPORT.PDF` is allowed, `report.pdf.exe` is rejected). Max size 10 MB (`10485760` bytes); empty files are rejected. Only the extension is checked: `mime_type` is stored as sent by the client but not validated in v0.
- **Rejection status**: checks run in order type → empty → size and the first failure wins. Wrong type → 400 (also when the file is too large as well), empty → 400, over 10 MB → 413.
- **Helpers**: `isAllowedFileType(fileName)`, `isAllowedFileSize(sizeBytes)`, `checkUpload({ name, sizeBytes })` → `{ ok: true }` or `{ ok: false, status: 400 | 413 }`; constants `MAX_UPLOAD_BYTES`, `ALLOWED_EXTENSIONS`.
- **Response DTOs**: JSON keys in camelCase, timestamps as ISO-8601 strings.
  - `UserDto`: `id`, `name`, `email`, `nickname`, `createdAt`. Never the password or its hash.
  - `DocumentDto`: `id`, `originalName`, `mimeType`, `sizeBytes`, `createdAt`. Never `reference` (the path on disk), `ownerId` or `shared`.

### Infrastructure
Everything server-side runs **through Docker Compose**, from a single root `docker-compose.yml` (it covers more than the DB now, so it lives at the repo root, not in `apps/db`). No plain `docker run`. The web app runs locally with Vite (`pnpm --filter @knowledge-hub/web dev`) and proxies `/auth` and `/files` to `http://localhost:3000`, so the session cookie stays same-origin.

#### Services
| Service | Image / build | Role | Ports | Depends on |
|---|---|---|---|---|
| `postgres` | `pgvector/pgvector:pg17` | PostgreSQL 17 with pgvector preinstalled | `5432:5432` | — |
| `migrate` | build `apps/api/Dockerfile`, target `migrate` | One-off job: runs `pnpm --filter @knowledge-hub/db migrate`, then exits | — | `postgres` (`service_healthy`) |
| `api` | build `apps/api/Dockerfile`, target `runtime` | NestJS API | `3000:3000` | `postgres` (`service_healthy`), `migrate` (`service_completed_successfully`) |

**postgres**
- Credentials from the root `.env` via `env_file` (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`)
- Named volume `pgdata` for persistence
- `healthcheck` with `pg_isready`
- Init scripts from `apps/db/init` mounted into `/docker-entrypoint-initdb.d` (they run only on the first start with an empty volume):
  - `01-extensions.sql` — `CREATE EXTENSION IF NOT EXISTS vector;` in the dev database
  - `02-test-db.sql` — creates the `knowledge_hub_test` database (used by e2e tests) and enables `vector` in it too
- Acceptance check: after `up`, `SELECT extversion FROM pg_extension WHERE extname = 'vector';` returns a row in both databases

**api**
- `DATABASE_URL=postgres://<user>:<password>@postgres:5432/<db>` (service name as host), `PORT=3000`, `STORAGE_DIR=/app/storage`, `SESSION_TTL_HOURS`, `NODE_ENV=production`
- Named volume `storage` mounted at `/app/storage`, so uploaded files survive container rebuilds
- `healthcheck` on `GET /health` (new endpoint: returns 200 when the DB answers `SELECT 1`; no auth)
- `restart: unless-stopped`

**`apps/api/Dockerfile`** (multi-stage, build context = repo root, because the API needs the `db` and `utils` workspace packages)
1. `base` — `node:24-alpine`, `corepack enable` for pnpm
2. `deps` — copies `pnpm-lock.yaml`, `pnpm-workspace.yaml` and the `package.json` files, runs `pnpm install --frozen-lockfile`
3. `build` — copies `apps/api`, `apps/db`, `apps/utils` and builds them
4. `migrate` — from `build`, `CMD pnpm --filter @knowledge-hub/db migrate`
5. `runtime` — `pnpm deploy --prod` output only, runs as the non-root `node` user, `CMD node dist/main.js`

A root `.dockerignore` excludes `node_modules`, `dist`, `storage`, `.env*` and `.git`.

#### Commands (root `package.json` scripts)
| Script | Command |
|---|---|
| `stack:up` | `docker compose up -d --build --wait` (postgres → migrate → api) |
| `stack:down` | `docker compose down` |
| `stack:reset` | `docker compose down -v` then `stack:up`. **Wipes the DB and uploaded files.** |
| `stack:logs` | `docker compose logs -f api` |
| `db:up` | `docker compose up -d --wait postgres` (DB only, for running the API locally with `pnpm --filter @knowledge-hub/api dev`) |

#### Environment
- Root `.env` (gitignored; `.env.example` committed with placeholders): `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `DATABASE_URL_TEST`, `SESSION_TTL_HOURS`, `STORAGE_DIR`
- Inside Compose the API reaches the DB at host `postgres`; from the host machine (local dev, e2e tests) it is `localhost:5432`.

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
- `./storage` (local dev) and the `storage` volume (Compose) are never served statically; downloads are out of scope. `./storage` is gitignored.
- Running the API in Compose has no hot reload; for day-to-day coding run `db:up` and the API locally.

## Risks / human gates (auth, data access, cost, security)
- Data is only accessible with an active session.
- Auth can be brute forced: no rate limiting, no external libraries, no JWT. `TODO` left at the login handler.
- Auth changes, new dependencies and migrations require approval (see CLAUDE.md).

## Test plan
Tests are written from this spec by the `spec-test-writer` agent before each phase is implemented; the implementing agent never writes or edits tests.

- **API E2E (Supertest against a real test DB, `pnpm run test:e2e`)**
  - Flow 1: sign up → log in → upload 2 files → delete 1 file → list files (1 left) → log out → `/files` returns 401
  - Flow 2: second user signs up → logs in → lists files (empty)
  - Rejections: wrong file type, oversized file, deleting another user's file → 404
- **API unit/component (Jest)**: password hashing, `SessionGuard`, DTO validation, services with mocked repository
- **Compose smoke check**: `stack:up` succeeds, `migrate` exits 0, `GET http://localhost:3000/health` returns 200, an uploaded file is still listed after `docker compose restart api`
- **db (Jest, real test DB)**: migration runner applies in order and skips already-applied files; `0001_init.sql` creates `users`, `sessions`, `documents` with their constraints (unique email case-insensitive, session status check, cascade on user delete); `vector` extension is present; `query()` helper
- **utils (Jest)**: pure helpers and upload-limit checks
- **UI component (RTL + Vitest)**: signup form, login form, protected route redirect, files list, upload form, delete button

## Phases (one branch each)
1. `chore/monorepo-scaffold` — pnpm workspace with `apps/{web,api,db,utils}`, strict TS, ESLint, Jest/Vitest, `.nvmrc`
2. `feat/utils` — shared types and upload limits
3. `chore/db-compose` — root `docker-compose.yml` with the `postgres` service (`pgvector/pgvector:pg17`, healthcheck, init scripts enabling `vector` + test DB), `db:up`, `.env.example`, `.dockerignore`
4. `feat/db-migrations` — `pg` pool, `query()` helper, migration runner, `0001_init.sql` (users, sessions, documents)
5. `feat/auth` — signup / login / logout / me, `SessionGuard`
6. `feat/files-api` — upload / list / delete
7. `chore/api-compose` — `apps/api/Dockerfile`, `/health`, `migrate` + `api` services, `stack:*` scripts
8. `feat/web-auth` — signup & login pages, auth context, protected routes
9. `feat/web-files` — files page (upload, list, delete, logout)
10. `test/api-e2e` — both E2E flows
