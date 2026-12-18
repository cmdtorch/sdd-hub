# Apply Report

## Manual checks

### projects :: Project archived — required before release
Reason: dangerous: closes every open link of the project at once, irreversibly
Steps: on a staging Hub, open the settings of a project with 2 open client links, press "Archive project" and confirm
Expected: the project shows "Archived"; both links are closed with reason "project archived" and their clients see "Answers closed"; the kit still accepts the project's token; no new link can be created

### teams :: Team deleted — required before release
Reason: dangerous: removes project access of many users at once, irreversibly
Steps: on a staging Hub, as an administrator open a team with 3 members and 2 projects, press "Delete team" and confirm
Expected: the team is gone from the Teams page; its members no longer see its projects unless another team, ownership, membership or the administrator role gives access; the audit log shows the deletion

### projects :: Token reissued — required before release
Reason: dangerous: irreversibly breaks the kit of every developer of the project until they set the new token
Steps: on a staging Hub, for a project whose kit is configured on two developer machines, press "Reissue token" in the settings and confirm; run `hub.mjs status` on both machines, then set the new token on one and run it again
Expected: the new token is shown once with the connection lines; the old token gets 401 on both machines; the machine with the new token works

### localization :: Client page in Azerbaijani
Reason: cannot be automated: a speaker of Azerbaijani judges whether the translations read naturally
Steps: switch the client link page and the developer and admin pages to AZ and read every screen
Expected: every text is natural Azerbaijani, with no English or Russian left and no cut-off text

## Not verified automatically

### deployment :: Docker image and Docker Compose stack (tasks 1.3, 20.1)
Reason: tests were not run — Docker is not available in the apply environment (developer decision Q46). The `Dockerfile` and `docker-compose.yml` (PostgreSQL 16, Mailpit, app) were written but `docker compose up --build` was never run; instead the backend was started with uvicorn and checked: it serves the built frontend at `/login` and answers `426 {"minApiVersion": 1}` on `/api/v1/` without the version header
Steps: `docker compose up --build`, then open `http://localhost:8000/login` and `curl -i http://localhost:8000/api/v1/answers/pending`
Expected: the sign-in page loads; the API answers 426 with `{"minApiVersion": 1}`; migrations ran on start
Consent: "согласен на оба" (developer, 2026-12-17)

### deployment :: PostgreSQL 16 and Mailpit of the plan
Reason: tests were not run on the planned stack — by Q46 the backend tests and the contract test ran on PostgreSQL 15 (`orca2-db`) instead of 16, and letters were captured by an in-process aiosmtpd SMTP sink instead of Mailpit
Steps: run the backend suite (`cd backend && uv run pytest`) against PostgreSQL 16 and send one sign-in letter through Mailpit
Expected: every test passes; the letter arrives in Mailpit in the page language
Consent: "согласен на оба" (developer, 2026-12-17)

## Weakened tests

None.

## Subagent runs

- 1. Project scaffolding — 1.1–1.4 — inherit — tests pass
- 2. Data model — 2.1–2.3 — inherit — 16 tests pass
- 13. Frontend foundation and localization — 13.1–13.4 — inherit — 27 tests pass
- 3. Kit API: authentication, upload and blobs — 3.1–3.4 — inherit — 72 tests pass
- 4. Kit API: state, answers and archive — 4.1–4.4 — inherit — 172 tests pass
- 5. Sign-in and sessions — 5.1–5.4 — inherit — 54 tests pass
- 6. Users, roles and invitations — 6.1–6.3 — inherit — 52 tests pass
- 7. Projects backend — 7.1–7.3 — inherit — 37 tests pass
- 8. Teams and admin backend — 8.1–8.3 — inherit — 37 tests pass
- 16. Developer sign-in and projects pages — 16.1–16.5 — inherit — 47 tests pass
- 9. Change tracking backend — 9.1–9.2 — inherit — 54 tests pass
- 18. Admin users and teams pages — 18.1–18.4 — inherit — 39 tests pass
- 10. Client links backend — 10.1–10.3 — inherit — 41 tests pass
- 11. Client answering backend — 11.1–11.3 — inherit — 53 tests pass
- 17. Developer project and change pages — 17.1, 17.2, 17.4, 17.5 — inherit — 39 tests pass ("Open as client" preview finished with group 15)
- 14. Client link page and question card — 14.1–14.3 — inherit — 26 tests pass
- 12. Audit log backend — 12.1–12.2 — inherit — 16 tests pass
- 20. Docker image and contract test — 20.1–20.2 — inherit — 15 tests pass, contract test passes against uvicorn
- 19. Admin projects, links and audit pages — 19.1–19.4 — inherit — 23 tests pass
- 15. Client review, viewer and states — 15.1–15.4, 17.3 — inherit — 31 tests pass
- full suite — — opus — every test passes (backend 531, frontend 232)
- full suite (backend rerun after the review fix) — — opus — every test passes
- fix: test review T1, T2 — 21.1 — opus — 16 tests pass
- E2E tests — 11 scenarios + 25 screen snapshots — opus — every test passes in its own runs; app fix: "Page not found" for developers on /admin
- full suite (after the E2E app fix) — — opus — every test passes (backend 533, frontend 233)
- fix: visual differences, attempt 1 — 25 screens — opus — 205 frontend tests pass; screens 25/25
- full suite (frontend, after the visual fix) — — opus — 233 tests pass
- E2E full run — — opus — 36 of 36 pass (retries 0)
