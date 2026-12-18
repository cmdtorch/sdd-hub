# CLAUDE.md — sdd-hub

Hub is a website where a client answers the clarifying questions of a development
team by one link, and sdd-kit pulls the answers back into the project repository.

- Talk to the user in Russian. Code and artifacts are in English; the UI is in
  RU/EN/AZ (Russian, English, Azerbaijani).
- The kit-Hub API is fixed by `docs/hub-api.md`, a copy from sdd-kit (version in its
  first line). The Hub implements it exactly. Never change it here: a contract change
  starts in the sdd-kit repository and comes here as a new copy.
- The only client of `/api/v1/*` is sdd-kit. Its rules — `synced` per question, one
  open link per question, a new `answerId` on every client edit, `426` with
  `minApiVersion` — are part of the contract and must be tested.
- The UI screens are in `openspec/changes/<change>/sources/ui/`; follow them.
- New work goes through `/openspec-new-change <name>` with schema `clarify`
  (`lean` for small, clear changes).

## Commands

- Run the app: `cd backend && uv run uvicorn hub.main:app --reload --port 8000`;
  frontend dev server `cd frontend && npm run dev` (http://localhost:5173, proxies to the backend)
- One test file: backend `cd backend && uv run pytest tests/<file>.py`; frontend
  `cd frontend && npx vitest run src/<file>.test.tsx`
- Full suite: `cd backend && uv run pytest`, `cd frontend && npm test`; checks
  `cd backend && uv run ruff check . && uv run ruff format --check .`, `cd frontend && npm run typecheck && npm run build`
