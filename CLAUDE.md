# knowledge-hub

## Stack (pin versions)

Node 24 LTS, React 19, NestJS.js 11, React Router, PostgreSQL 17 + pgvector, Python 3. 13 + FastAPI, Pydantic v2

## Commands

- install: pnpm ci - test: pnpm test - lint: pnpm run lint
- api e2e: pnpm run test:e2e - compose up: docker compose up -docker

## Structure

apps/web (front: React, React Router), apps/api (back: NestJS), apps/db (docker-compose, SQL migrations, pg query helper), apps/utils (shared framework-free types/helpers), services/ai-service (FastAPI, later), deploy/helm (later)

## Code style

TypeScript strict, no `any`. DTOs validated with class-validator + class-transformer (no Zod). SQL only parametrized queries no ORM.

## Git workflow

Small branches, conventional commits, never push to main, test must pass before commit.

## Bundaries

- [ok] Always: write or update test, run lint + tests, explain non-obvious choises
- [warning] Ask first: new dependencies, DB migrations, auth changes, anything in deploy
- [never] Never: commit secrets, edit applied migrations, disable tests, add `synchronize: true`
