# Test commands

- One file: `cd backend && uv run pytest <file>`
- Failed only: `cd backend && uv run pytest --lf`
- Full suite: `cd backend && uv run pytest && cd ../frontend && npm test`

Notes (free text, not read by the kit):

- A frontend test file runs with `cd frontend && npx vitest run <file>` (the path relative to `frontend/`, e.g.
  `src/client/QuestionCard.test.tsx`). Backend paths are relative to `backend/`, e.g. `tests/kit/test_upload.py`.
- E2E tests run only through `node openspec/tooling/bin/e2e-run.mjs --change <change>` (see `openspec/protocols/e2e.md`).
- Backend tests need the PostgreSQL test database `sdd-hub-test` (see README.md and `.env.local`).
