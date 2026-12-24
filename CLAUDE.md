# knowledge-hub

Spec: `docs/spec-v0.md` is the source of truth. Read it before any task.

## Stack (pin versions)

Node 24 LTS, pnpm workspaces, TypeScript (strict), NestJS 11, React 19 + React Router (Vite), PostgreSQL 17 + pgvector (extension unused until later), Python 3.13 + FastAPI + Pydantic v2 (later)

## Commands

- install: `pnpm install --frozen-lockfile`
- test: `pnpm test`
- lint: `pnpm run lint`
- api e2e: `pnpm run test:e2e` (needs the test DB)
- stack up (postgres + migrate + api): `pnpm run stack:up` → `docker compose up -d --build --wait`
- db only (API run locally): `pnpm run db:up` → `docker compose up -d --wait postgres`
- Compose only, never plain `docker run`
- migrate: `pnpm --filter @knowledge-hub/db migrate` (after phase 4)

## Structure

apps/web (front: React, React Router), apps/api (back: NestJS), apps/db (Postgres init scripts, SQL migrations, pg query helper), root docker-compose.yml (postgres + migrate + api), apps/utils (shared framework-free types/helpers), services/ai-service (FastAPI, later), deploy/helm (later)

## Code style

TypeScript strict, no `any`. DTOs validated with class-validator + class-transformer (no Zod). SQL only through parameterized queries (`$1`, `$2`, …), no ORM.
No add comments or explanation comments unless it is strictly necessary

## Git workflow

One spec phase per branch (named as in the spec's Phases), small diffs, conventional commits, never push to main, tests must pass before commit. Stop after each phase for human review.

## Boundaries

- ✅ Always: write or update tests, run lint + tests, explain non-obvious choices
- ⚠️ Ask first: new dependencies (beyond the spec's list), DB migrations, auth changes, anything in deploy/
- 🚫 Never: commit secrets or `.env`, commit `storage/`, edit applied migrations, disable or skip tests, build SQL from strings
