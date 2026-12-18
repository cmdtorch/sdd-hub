# Tasks

## 1. Project scaffolding

Depends on: none
Area: backend/, frontend/, docker-compose.yml, .env.example, README.md, CLAUDE.md
Shared: dependencies, settings, docker

- [x] 1.1 Create `backend/` (FastAPI app `hub`, settings from the environment variables of design.md, `/healthz`) with pytest configured; verify `pytest` runs a health test green
- [x] 1.2 Create `frontend/` (React + TypeScript + Vite, React Router, TanStack Query, Vitest + Testing Library); verify `npm run build` and `npm test` pass on a smoke test
- [x] 1.3 Add `docker-compose.yml` with PostgreSQL 16, Mailpit and the app, and `.env.example`; verify `docker compose up -d` serves `/healthz` with 200
- [x] 1.4 Document the run and test commands in `README.md` and replace the TBD commands and the "client-facing UI is in Russian" line of `CLAUDE.md` (now RU/EN/AZ); verify the documented commands run as written

## 2. Data model

Depends on: 1
Area: backend/hub/models/, backend/migrations/, backend/tests/conftest.py, backend/tests/test_models.py
Shared: migrations, database

- [x] 2.1 Write failing tests for the one-open-link index (a second open link with the same question fails, a closed one does not) and verify they fail
- [x] 2.2 Add SQLAlchemy models and the first Alembic migration for every table of design.md (users, sign-in tokens, teams, members, projects, project members, changes, files, questions, blobs, links, drafts, client answers, audit events) with the partial unique index; verify `alembic upgrade head` on an empty database and the tests of 2.1 pass
- [x] 2.3 Add the test fixtures: a migrated test database truncated per test, a temporary `BLOB_DIR`, a controllable clock and factories for users, teams, projects, changes, links; verify a fixture test creates and reads back a project

## 3. Kit API: authentication, upload and blobs

Depends on: 2
Area: backend/hub/kit/, backend/tests/kit/
Shared: database

- [x] 3.1 Write failing integration tests for every scenario of the kit-api requirements "Token authentication", "API version check", "Upload of a change" and "Blob upload" and verify they fail
- [x] 3.2 Implement the `/api/v1/` dependency (version first, `426 {"minApiVersion": 1}`, then bearer token, `401`) and the project lookup by token hash; verify the authentication and version tests pass
- [x] 3.3 Implement `POST /api/v1/changes/{change}/upload` (create, replace files and questions, `present` flag, per-project `missing`, `400` on a malformed body); verify the upload tests pass
- [x] 3.4 Implement `PUT /api/v1/blobs/{sha256}` streaming with hash check, the 52 428 800-byte limit (`413`), the listed-SHA rule (`400`) and the disk layout of design.md; verify the blob tests pass

## 4. Kit API: state, answers and archive

Depends on: 3
Area: backend/hub/kit/, backend/tests/kit/
Shared: database

- [x] 4.1 Write failing integration tests for every scenario of the kit-api requirements "State of a change", "Pending answers", "Pending answers of one change", "A new answer id on every client edit", "Marking answers as pulled", "Synced value of a question" and "Archiving a change" and verify they fail
- [x] 4.2 Implement `GET /api/v1/changes/{change}`, `GET /api/v1/answers/pending` and `GET /api/v1/changes/{change}/answers?pending=1` with lazy link expiry; verify their tests pass
- [x] 4.3 Implement `POST …/answers/pulled` (current `answerId` only, store `synced`) and `POST …/archive` (close open links with reason `archived`, idempotent); verify their tests pass
- [x] 4.4 Implement the coding-stage rule on upload (first file list with top-level `tasks.md` sets `coding_started_at` and closes open links with reason `coding`); verify the change-tracking "Coding stage" scenarios "Tasks file closes the open links" and "Nested tasks file does not count" pass

## 5. Sign-in and sessions

Depends on: 2
Area: backend/hub/auth/, backend/hub/mail/, backend/tests/auth/
Shared: database

- [x] 5.1 Write failing integration tests for the developer-access requirements "Sign-in with GitHub", "Sign-in by an email link", "Only invited people get in", "First administrator from the configuration" and "Developer pages need a session" and verify they fail
- [x] 5.2 Implement email sign-in links (hashed single-use tokens, 24 hours), the SMTP sender with RU/EN/AZ templates and the session cookie (30 days); verify the email-link and session tests pass with letters read from Mailpit
- [x] 5.3 Implement GitHub OAuth sign-in matched by verified emails, stubbed at the provider boundary in tests, and the configured administrator from `ADMIN_EMAIL`; verify the GitHub, refusal and first-administrator tests pass
- [x] 5.4 Implement the localization requirement "Email language" (sign-in letter in the page language); verify the scenario test passes

## 6. Users, roles and invitations

Depends on: 5
Area: backend/hub/users/, backend/hub/permissions.py, backend/tests/users/
Shared: database

- [x] 6.1 Write failing integration tests for the developer-access requirements "Invitations", "Roles" and "Closing a user's access", the teams requirements "Users page", "Adding a user" (API part) and "User page" (API part), and "Invitation language", and verify they fail
- [x] 6.2 Implement the permission module of design.md (sees project, manages members, configured administrator rules) and the admin-only guard answering `404` to developers; verify "Developer cannot open administration" passes
- [x] 6.3 Implement invitations (validation messages, re-invitation restores access), role changes by the configured administrator only, and closing access with session invalidation; verify the tests of 6.1 pass

## 7. Projects backend

Depends on: 6
Area: backend/hub/projects/, backend/tests/projects/
Shared: database

- [x] 7.1 Write failing integration tests for the projects requirements "Project list", "Creating a project", "Project members", "Token shown once", "Reissuing the token" and "Archiving a project" and verify they fail
- [x] 7.2 Implement project creation with owner (open to no team), token issue shown once, masked token, reissue and archive (closing links with reason `project archived`); verify their tests pass
- [x] 7.3 Implement project members (owner and administrators only, existing users only) and the project list with case-insensitive search; verify their tests pass

## 8. Teams and admin backend

Depends on: 7
Area: backend/hub/teams/, backend/hub/admin/, backend/tests/teams/
Shared: database

- [x] 8.1 Write failing integration tests for the teams requirements "Project visibility through teams", "Teams page", "Team page" and "Admin projects pages" and verify they fail
- [x] 8.2 Implement teams (create, rename, delete with name checks), members, project teams and the visibility query (owner, member, team, administrator); verify their tests pass
- [x] 8.3 Implement the admin read models: users list with project counts and the no-project warning, user page projects with their reasons, admin project page with who sees it; verify their tests pass

## 9. Change tracking backend

Depends on: 4, 7
Area: backend/hub/changes/, backend/tests/changes/
Shared: database

- [x] 9.1 Write failing integration tests for the change-tracking requirements "List of changes", "Change page summary", "Question cards", "Question filter", "Files of a change", "Uploads to archived changes and projects" and "Change states" (API parts) and verify they fail
- [x] 9.2 Implement the website API for a project's changes (tabs and counts, newest upload first) and a change page (counters, statuses in the order of the spec, filter, files with "Not uploaded", file download for developers); verify their tests pass

## 10. Client links backend

Depends on: 9
Area: backend/hub/links/, backend/tests/links/
Shared: database

- [x] 10.1 Write failing integration tests for every scenario of the client-links requirements "Creating a link", "One open link per question", "Closing a link", "Automatic closing", "Author losing access" and "Admin links page", and "Answer sent before coding stays locked", and verify they fail
- [x] 10.2 Implement link creation (validation, `sources/` files only, unguessable token, 7 days, `synced` from the latest upload, `409` on conflicts, archived change or project, answered-before-coding questions) and closing by any developer who sees the project; verify their tests pass
- [x] 10.3 Implement the admin links list with team, "Only open", author and project filters and the "no access to project" mark; verify their tests pass

## 11. Client answering backend

Depends on: 10
Area: backend/hub/client/, backend/tests/client/
Shared: database

- [x] 11.1 Write failing integration tests for the client-answering requirements "Link page", "Kinds of answers", "Team answer to confirm", "Draft on the Hub", "Review and send", "Changes after the first send", "Latest wording", "Materials and viewer" (file access) and "Answers closed" (API parts) and verify they fail
- [x] 11.2 Implement the client API: link payload (latest wording, round labels, team answer letters), drafts, send, immediate send after the first send with a new `answerId`, the never-empty rule and `asked` snapshots; verify their tests pass
- [x] 11.3 Implement closed links (reason texts, sent answers read-only, `409` on writes, unsent drafts stay unsent), unknown link `404` and chosen-files-only downloads with the security headers of design.md; verify their tests pass

## 12. Audit log backend

Depends on: 8, 11
Area: backend/hub/audit/, backend/tests/audit/
Shared: database

- [x] 12.1 Write failing integration tests for every scenario of the audit-log requirements "Recorded events" and "Audit page" and verify they fail
- [x] 12.2 Record an audit event, with the team snapshot, at each action of groups 4–11 and implement the audit list API with the team filter, newest first; verify the tests of 12.1 pass

## 13. Frontend foundation and localization

Depends on: 1
Area: frontend/src/app/, frontend/src/i18n/, frontend/src/api/
Shared: dependencies

- [x] 13.1 Write failing component tests for the localization scenarios "Russian browser", "Unsupported browser language", "Dates follow the language", "Client switches language" and "Developer switches language" and verify they fail
- [x] 13.2 Add i18next with `ru`, `en`, `az` catalogues, browser detection, the choice stored in `localStorage`, date formatting and the RU/EN/AZ switcher component; verify the tests of 13.1 pass
- [x] 13.3 Add the typed API client, the app layout with header and the admin layout with side menu; verify a test of the teams scenario "Admin navigation" passes
- [x] 13.4 Add a test that every key exists in all three catalogues; verify it passes

## 14. Client link page and question card

Depends on: 11, 13
Area: frontend/src/client/
Shared: none

- [x] 14.1 Write failing component tests for the client-answering scenarios of "Link page", "Question card", "Kinds of answers" and "Team answer to confirm" and verify they fail
- [x] 14.2 Build the `client-link-page` per [the draft mockup](sources/ui/01-client-link.png) and [the sent mockup](sources/ui/02-client-link-sent.png) with the language switcher; verify its tests pass
- [x] 14.3 Build the `client-question-card` per [the draft card](sources/ui/03-client-question.png) and [the sent card](sources/ui/04-client-question-sent.png) with Other text, note and team answer box, saving the draft or sending at once; verify its tests pass

## 15. Client review, viewer and states

Depends on: 14
Area: frontend/src/client/
Shared: none

- [x] 15.1 Write failing component tests for the client-answering scenarios of "Review and send", "Materials and viewer", "Client states" and "Answers closed" and verify they fail
- [x] 15.2 Build the `client-review-send` page per [the review mockup](sources/ui/06-client-review.png); verify its tests pass
- [x] 15.3 Build the `client-attachment-viewer` per [the viewer mockup](sources/ui/05-client-attachment.png) with pdf.js pages one under another, markdown, images and "Download"; verify its tests pass
- [x] 15.4 Build the loading, load-error and closed states of the `client-link-page` per [the states mockup](sources/ui/08-client-states.png), with the reason texts and "View my answers"; verify its tests pass

## 16. Developer sign-in and projects pages

Depends on: 7, 13
Area: frontend/src/dev/auth/, frontend/src/dev/projects/
Shared: none

- [x] 16.1 Write failing component tests for the developer-access and projects scenarios that the sign-in, project list, new project and settings screens show and verify they fail
- [x] 16.2 Build the `dev-login` page per [the sign-in mockup](sources/ui/09-dev-login.png) with the email-sent, access-denied and link-expired states; verify its tests pass
- [x] 16.3 Build the `dev-projects` list per [the projects mockup](sources/ui/10-dev-projects.png) with search and language switcher, and its empty state per [the states mockup](sources/ui/16-dev-states.png); verify its tests pass
- [x] 16.4 Build the `dev-new-project` form and token reveal page per [the new project mockup](sources/ui/11-dev-new-project.png); verify its tests pass
- [x] 16.5 Build the `dev-project-settings` tab per [the settings mockup](sources/ui/15-dev-project-settings.png) with masked token, reissue, archive and the new members section; verify its tests pass

## 17. Developer project and change pages

Depends on: 10, 16
Area: frontend/src/dev/changes/, frontend/src/dev/links/
Shared: none

- [x] 17.1 Write failing component tests for the change-tracking scenarios and the client-links scenarios of the new link form and verify they fail
- [x] 17.2 Build the `dev-project` page per [the project mockup](sources/ui/12-dev-project.png) with the tabs, the changes table and the loading placeholder; verify its tests pass
- [x] 17.3 Build the `dev-change` page per [the change mockup](sources/ui/13-dev-change.png) with question cards, filter, files, links panel, copy, "Open as client" preview and close with confirmation; verify its tests pass
- [x] 17.4 Build the `dev-new-link` form per [the new link mockup](sources/ui/14-dev-new-link.png) with locked questions and the client preview; verify its tests pass
- [x] 17.5 Build the `dev-states` of a change per [the states mockup](sources/ui/16-dev-states.png): stale upload, no questions, all answered with "Close link"; verify their tests pass

## 18. Admin users and teams pages

Depends on: 8, 13
Area: frontend/src/admin/users/, frontend/src/admin/teams/
Shared: none

- [x] 18.1 Write failing component tests for the teams and developer-access scenarios of the users and teams screens and verify they fail
- [x] 18.2 Build the `admin-users` page per [the users mockup](sources/ui/17-admin-users.png) and the `admin-user-detail` page per [the user mockup](sources/ui/18-admin-user.png), with the read-only role switch for other administrators; verify their tests pass
- [x] 18.3 Build the `admin-add-user` form per [the add user mockup](sources/ui/19-admin-add-user.png) with validation messages and the projects preview; verify its tests pass
- [x] 18.4 Build the `admin-teams` page per [the teams mockup](sources/ui/20-admin-teams.png) and the `admin-team-detail` page per [the team mockup](sources/ui/21-admin-team.png) with rename and delete dialogs; verify their tests pass

## 19. Admin projects, links and audit pages

Depends on: 10, 12, 13
Area: frontend/src/admin/projects/, frontend/src/admin/links/, frontend/src/admin/audit/
Shared: none

- [x] 19.1 Write failing component tests for the teams "Admin projects pages" scenarios, the client-links "Admin links page" scenarios and the audit-log "Audit page" scenarios and verify they fail
- [x] 19.2 Build the `admin-projects` page per [the projects mockup](sources/ui/22-admin-projects.png) and the `admin-project-detail` page per [the project mockup](sources/ui/23-admin-project.png); verify their tests pass
- [x] 19.3 Build the `admin-links` page per [the links mockup](sources/ui/24-admin-links.png) with team, "Only open", author and project filters; verify its tests pass
- [x] 19.4 Build the `admin-audit` page per [the audit mockup](sources/ui/25-admin-audit.png) with the team filter; verify its tests pass

## 20. Docker image and contract test

Depends on: 4, 11
Area: Dockerfile, docker-compose.yml, contract/
Shared: docker, ports

- [x] 20.1 Write the `Dockerfile` that builds the frontend and serves it from the backend, running migrations on start; verify `docker compose up --build` serves the sign-in page and `/api/v1/` answers `426` without a version header
- [x] 20.2 Write `contract/run.mjs` for the kit-api scenario "Client answer reaches the repository" (sdd-kit 0.10.0 upload, status, pull) and verify it passes against the running stack

## 21. Final checks

Depends on: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20
Area: unknown
Shared: database, docker, ports

- [x] 21.1 Run the `test-reviewer` subagent and fix its blocker and major findings
- [x] 21.2 Run the full backend and frontend suites, lint, type checks and the build, and fix what fails
- [x] 21.3 Write `apply-report.md` with the manual rows of the verification plan
- [x] 21.4 Run `node openspec/tooling/checks/check-traceability.mjs --change hub-mvp --markers` and fix what it reports
