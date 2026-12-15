# knowledge-hub

## Stack (pin versions)

Node 24 LTS, React 19, NestJS.js 11, React Router, PostgreSQL 17 + pgvector, Python 3. 13 + FastAPI, Pydantic v2

## Commands

- install: pnpm ci - test: pnpm test - lint: pnpm run lint
- api e2e: pnpm run test:e2e - compose up: docker compose up -docker

## Structure

apps/api (NestJS), apps/web(React, React Router), services/ai-service(FastAPI), deploy/helm

## Code style

TypeScript strict, no `any`. DTOs validated with class-validator (Zod). SQL only parametrized queries no ORM.

## Git workflow

Small branches, conventional commits, never push to main, test must pass before commit.

## Bundaries

- [ok] Always: write or update test, run lint + tests, explain non-obvious choises
- [warning] Ask first: new dependencies, DB migrations, auth changes, anything in deploy
- [never] Never: commit secrets, edit applied migrations, disable tests, add `synchronize: true`
