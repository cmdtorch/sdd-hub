# Design

## Context

The repository holds no application code yet: this change builds the Hub from nothing (see proposal.md — Why) [desc]. The kit API is fixed by the copied contract and must be served exactly [D1]. The backend is Python with FastAPI, the frontend React built with Vite, both in this repository [Q32]; data lives in PostgreSQL [Q33], uploaded files on the server's disk [Q34], email goes out over SMTP [Q35], and the Hub runs as a Docker image with Docker Compose [Q36].

## Goals / Non-Goals

**Goals:**

- One deployable application: the FastAPI backend serves the kit API, a JSON API for the website and the built React files [Q32][Q36].
- The kit API is covered by contract-level integration tests and by the round trip with sdd-kit 0.10.0 [desc][D1].
- Browser tests run against the real backend on an empty test database [Q19].

**Non-Goals:**

- No background job queue: expiry of links is evaluated when a link is read, and emails are sent within the request [Q8][Q35].
- No deletion of stored files or audit entries [Q37][Q38].
- No server-side rendering; the website is a single-page application [Q32].

## Decisions

### Repository layout

`backend/` (FastAPI app `hub`, Alembic migrations, pytest tests), `frontend/` (React + TypeScript + Vite, Vitest tests), `e2e/` (Playwright), `contract/` (the sdd-kit round-trip test), `docker-compose.yml` and a `Dockerfile` that builds the frontend and serves it from the backend [Q32][Q36][Q19][desc]. Alternative: two images (nginx + API); rejected as one more moving part for a small team tool [Q36].

### Backend stack

FastAPI with SQLAlchemy 2 (async) and Alembic, Pydantic models, `psycopg` driver, `aiosmtplib` for mail, `authlib` for GitHub OAuth [Q32][Q33][Q35][Q1]. Tests use pytest with `httpx.AsyncClient` against the app and a real PostgreSQL started by Docker Compose (a separate test database, created and migrated per test session, tables truncated per test) [Q33][Q19].

### Data model

Tables [Q2][Q41][Q43][D1]:

- `users` (email unique, name, role `developer|admin`, access `open|closed`, last_sign_in, language), `sign_in_tokens` (hash, user, purpose `sign_in|invitation`, expires_at, used_at) [Q1][Q31].
- `teams`, `team_members`, `project_teams`, `project_members` [Q2][Q43].
- `projects` (name, slug, owner, token_hash, token_last4, archived_at) [Q4][Q5][Q41].
- `changes` (project, name, branch, schema, kit_version, last_upload_at, archived_at, coding_started_at) and `change_files` (change, path, sha256, size) [D1][Q25].
- `questions` (change, number, round, text, why, multiple, options JSON, recommended, answer, follow_up_of, synced, present) — `present=false` when the latest upload dropped it [D1][Q12].
- `blobs` (project, sha256, size, stored path) — per project, as the `missing` rule reads [D1].
- `links` (change, author, name, public token, created_at, expires_at, closed_at, close_reason, closed_by), `link_questions`, `link_files` [Q8][Q16][Q26].
- `drafts` (link, question number, letters, other, note) and `client_answers` (link, question number, answer_id, letters, other, note, asked JSON, sent_at, pulled_answer_id) [Q9][D1].
- `audit_events` (at, actor user or `client|hub`, kind, params JSON, team ids snapshot) [Q28][Q38].

The one-open-link rule is enforced by a partial unique index on `link_questions (change, question_number) WHERE open`, maintained in the same transaction that creates or closes links, so a race ends in `409` [D1].

### Tokens and secrets

Project tokens are `hub_` + 32 random bytes in base64url, stored as SHA-256 hash plus the last 4 characters [Q4][Q5]. Client link tokens are 24 random bytes in base64url in the link address `/l/<token>` [desc]. Sign-in and invitation tokens are single-use, stored hashed, expire after 24 hours [Q31]. Sessions are signed HTTP-only cookies holding a server-side session id (30 days), invalidated when access closes [Q28].

### Kit API

A FastAPI router under `/api/v1/` with a dependency that checks `X-SDD-Hub-API` first (`426 {"minApiVersion": 1}`) and then the bearer token (`401`) [D1]. Upload runs in one transaction: replace `change_files`, upsert `questions` and mark absent ones `present=false`, compute `missing` against `blobs` of the project, and on the first file list holding `tasks.md` set `coding_started_at` and close open links with reason `coding` [D1][Q25][Q26]. Blob PUT streams the body to a temporary file while hashing, refuses past 52 428 800 bytes with `413`, then moves the file to `<BLOB_DIR>/<project>/<sha256[:2]>/<sha256>` [Q15][Q34]. `answerId` is `a-` + 12 random hex characters, new on every client write that reaches the team [D1].

### Link lifetime

A link is open when `closed_at` is null and `now < expires_at`; an expired link is closed lazily, with reason `expired` and an audit event, the first time any request reads it [Q8]. Archive of a change, the coding stage and archive of a project close links in the same transaction [Q16][Q26][Q6].

### Website API and pages

A JSON API under `/api/web/` (session cookie, CSRF header) for developer and admin pages and `/api/client/<link token>` for the client page [desc]. Permission checks sit in one module: who sees a project (owner, member, team member, administrator), who manages members (owner, administrator), who manages roles and administrators' access (configured administrator) [Q2][Q27][Q39][Q41][Q42][Q45]. React pages use React Router and TanStack Query; texts go through `i18next` with `ru`, `en`, `az` catalogues, detection from `navigator.languages`, and the choice stored in `localStorage` [Q20].

### Viewer

PDFs are rendered with `pdfjs-dist`, every page one under another; markdown with `react-markdown` without raw HTML; images with `<img>` [Q14][Q13]. Files are served through the link token only when chosen for the link, with `Content-Disposition` for download [Q14].

### Email

SMTP settings come from the environment; letters are rendered from templates in the three languages [Q35][Q20]. The E2E and integration tests use a capturing SMTP sink (Mailpit in Docker Compose) and read the letters through its API [Q19].

### Configuration

Environment variables: `DATABASE_URL`, `BLOB_DIR`, `HUB_BASE_URL`, `ADMIN_EMAIL`, `SESSION_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` [Q22][Q1][Q34][Q35].

### Contract test

`contract/run.mjs` starts nothing itself: it expects the stack up, creates a project through the website API with a test session, installs sdd-kit 0.10.0 (`npx github:cmdtorch/sdd_kit#v0.10.0 install`) into a temporary folder, writes a change with one question, runs `hub.mjs upload`, creates a link, sends a client answer through the client API, runs `hub.mjs status` and `pull`, and checks `clarifications.md` [desc][D1].

## Screens

| Screen | Pages and components |
|---|---|
| client-link-page | ClientLinkPage, ProgressCard, MaterialsList, QuestionList, ClosedState, LoadErrorState, LanguageSwitcher [U1][U2][U8] |
| client-question-card | QuestionCard, OptionList, OtherField, NoteField, TeamAnswerBox [U3][U4] |
| client-attachment-viewer | FileViewer (PdfView, ImageView, MarkdownView) [U5] |
| client-review-send | ReviewPage, PartialSendWarning [U6] |
| dev-login | SignInPage, EmailSentState, AccessDeniedState, LinkExpiredState [U9] |
| dev-projects | ProjectsPage, ProjectSearch, AppHeader with LanguageSwitcher [U10] |
| dev-new-project | NewProjectPage, TokenRevealPage [U11] |
| dev-project | ProjectPage, ChangesTable, ChangeStatusTabs [U12] |
| dev-change | ChangePage, QuestionCardDev, QuestionFilterTabs, LinksPanel, ChangeFiles, FileViewer [U13] |
| dev-new-link | NewLinkPage, QuestionPicker, AttachmentPicker, ClientPreview [U14] |
| dev-project-settings | ProjectSettingsPage, TokenSection, ProjectMembers (new), ArchiveProject [U15] |
| dev-states | EmptyProjects, ProjectSkeleton, StaleUploadBanner, NoQuestions, AllAnswered [U16] |
| admin-users | AdminLayout, UsersPage, NoTeamWarning [U17] |
| admin-user-detail | UserPage, RoleSwitch, TeamChips, UserLinks, CloseAccess [U18] |
| admin-add-user | InviteUserPage, VisibleProjectsPreview [U19] |
| admin-teams | TeamsPage, CreateTeamDialog, UnsharedProjectsNotice [U20] |
| admin-team-detail | TeamPage, MembersTab, ProjectsTab, RenameTeamDialog [U21] |
| admin-projects | AdminProjectsPage [U22] |
| admin-project-detail | AdminProjectPage, ProjectTeamsEditor, WhoSeesList [U23] |
| admin-links | AdminLinksPage, LinkFilters [U24] |
| admin-audit | AuditPage, TeamFilter [U25] |

## Risks / Trade-offs

- [Lazy expiry leaves a link "open" in the database past its date until read] → every read path, the kit's `GET /changes/{change}` included, applies the expiry rule before answering [Q8][D1].
- [Blobs on local disk tie the Hub to one server] → the blob store sits behind one small interface so an object store can replace it later [Q34].
- [Files and audit entries are never deleted, so storage grows] → accepted by the answers; the disk usage is visible in Docker volumes [Q37][Q38].
- [Lost SMTP delivery locks people out of email sign-in] → GitHub sign-in stays available and the send error is shown to the user [Q1][Q35].
- [pdf.js and markdown rendering of untrusted files] → markdown without raw HTML, files served with `Content-Security-Policy: sandbox` and `X-Content-Type-Options: nosniff` [Q14].

## Assumptions & Open Questions

- Expired links are closed lazily on the first read after their expiry instead of by a scheduled job. [assumption]
- The test suites and E2E capture outgoing email with Mailpit instead of a real SMTP server. [assumption]
- The contract test installs sdd-kit 0.10.0 from `github:cmdtorch/sdd_kit#v0.10.0`, the install command the U16 mockup shows. [assumption]
