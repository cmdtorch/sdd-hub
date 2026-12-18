# sdd-hub

Hub is a website where a client answers the clarifying questions of a development team by one
link, and [sdd-kit](https://github.com/cmdtorch/sdd_kit) pulls the answers back into the project
repository. The kit-Hub API is fixed by `docs/hub-api.md`.

- `backend/` — FastAPI app `hub` (Python 3.12, managed with [uv](https://docs.astral.sh/uv/)), pytest tests.
- `frontend/` — React + TypeScript + Vite, Vitest + Testing Library tests.
- `docker-compose.yml` — PostgreSQL 16, Mailpit and the app.

## Configuration

Settings come from environment variables (see `.env.example`). When run directly, the backend
also reads the git-ignored repository-root file `.env.local`; real environment variables win over it.
`DATABASE_URL` wins; when it is unset the URL is composed from `DB_HOST`, `DB_PORT`, `DB_USER`,
`DB_PASSWORD` and `DB_NAME`. Tests use `TEST_DATABASE_URL`, or the same parts with the database
`sdd-hub-test`.

## Install

```sh
cd backend && uv sync
cd frontend && npm ci
```

## Run

Backend (serves `/healthz`, the APIs and the built frontend) on http://localhost:8000:

```sh
cd backend && uv run alembic upgrade head
cd backend && uv run uvicorn hub.main:app --reload --port 8000
```

The backend serves the frontend built by `cd frontend && npm run build` from `FRONTEND_DIST`
(default `frontend/dist`): built files by path, and `index.html` for every other page path
(`/login`, `/l/<token>`, `/p/...`). Paths under `/api/` and `/healthz` are never shadowed.

Frontend dev server on http://localhost:5173 (proxies `/api` and `/healthz` to the backend at
http://localhost:8000; override with `HUB_BACKEND_URL`):

```sh
cd frontend && npm run dev
```

With Docker: copy `.env.example` to `.env`, then `docker compose up --build -d`. The
repository-root `Dockerfile` builds the frontend with Node, runs the backend with uv, serves the
built frontend from `/app/frontend` and runs `alembic upgrade head` on every start.

## Tests

The backend tests share one test database: do not run two backend test runs at once.

| What | Command |
|---|---|
| Backend, one file | `cd backend && uv run pytest tests/test_health.py` |
| Backend, full suite | `cd backend && uv run pytest` |
| Frontend, one file | `cd frontend && npx vitest run src/App.test.tsx` |
| Frontend, full suite | `cd frontend && npm test` |

## E2E tests (Playwright)

`e2e/` holds the Playwright tests of the user paths through the web interface, against the real
backend on its own empty PostgreSQL database `sdd-hub-e2e` (same host and user as the
application; the password comes from `.env.local`).

```sh
cd e2e && npm ci && npx playwright install chromium   # once
cd frontend && npm run build                           # the backend serves the built frontend
node openspec/tooling/bin/e2e-run.mjs --change <change>                  # every test, recorded
node openspec/tooling/bin/e2e-run.mjs --change <change> -- teams.spec.ts # one file
```

- Playwright starts the Hub itself with `npm run e2e:serve` (in `e2e/`): `alembic upgrade head` on
  `sdd-hub-e2e`, then uvicorn on http://localhost:8100 with the settings of `e2e/hub-env.json`
  (configured administrator, session secret) and a temporary blob folder. A Hub already answering
  on port 8100 is reused; `E2E_BASE_URL` points the tests at another address.
- Each test creates its own users, sessions, teams, projects, changes and links with unique names
  (`e2e/helpers/`): sessions with `uv run python -m hub.cli contract-session --email <e> [--role admin]`,
  projects and teams through the website API, changes through the kit API. Tests never clean the
  database, so they run in parallel.
- `e2e/tests/screens.spec.ts` saves snapshots of every screen of the mockups into
  `<system temp folder>/hub-mvp-screens/` for the visual check; it asserts nothing about looks.

## Contract test with sdd-kit

`contract/run.mjs` (Node 22) checks the round trip with sdd-kit 0.10.0 against a running Hub
(kit-api scenario "Client answer reaches the repository"). It starts nothing: run the backend
first (with a migrated database). It needs network access to GitHub and npm to install the kit
into a temporary folder.

```sh
node contract/run.mjs                          # Hub at http://localhost:8000 (HUB_URL overrides)
```

The website API has no sign-in for tests, so the script takes a session cookie from the Hub's
command line, `uv run python -m hub.cli contract-session --email contract@example.test` run in
`backend/` (same database settings as the running Hub). Against the Docker stack:
`HUB_SESSION_COMMAND="docker compose exec -T app python -m hub.cli contract-session --email contract@example.test" node contract/run.mjs`.
`KEEP_TMP=1` keeps the temporary project.

## Checks

| What | Command |
|---|---|
| Backend lint and format | `cd backend && uv run ruff check . && uv run ruff format --check .` |
| Frontend type check | `cd frontend && npm run typecheck` |
| Frontend build | `cd frontend && npm run build` |
