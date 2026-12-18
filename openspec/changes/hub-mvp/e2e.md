# E2E Stage

Mode: real backend
Tests: e2e/
Start: command `npm run e2e:serve`
Note: no Docker (Q46): the stage starts uvicorn serving the built frontend on the empty PostgreSQL database `sdd-hub-e2e`; tests create users and sessions with `hub.cli contract-session` and projects and changes through the website and kit APIs.

## Scenarios
- developer-access :: Not signed in
- developer-access :: Developer cannot open administration
- projects :: Project created by a developer
- projects :: Token revealed after creation
- client-links :: Link created
- client-links :: Colleague closes a link
- client-answering :: Partial send
- client-answering :: Closed by a developer
- change-tracking :: Client answer shown
- teams :: Developer sees the union of team projects
- audit-log :: Client send recorded

## Screens
| Screenshot | Result | Differences | Reason |
|---|---|---|---|
| 01-client-link.png | accepted | no author role ("Разработчик") and no intro text (no such data in the API); author line "Отправитель: Анна Петрова · 12 декабря" on one line as the spec words it; material rows show kind and size, no description (no data) | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 02-client-link-sent.png | accepted | button reads "Ответить на оставшиеся 2" (spec text) instead of "Ответить на оставшиеся" | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 03-client-question.png | no differences | — | — |
| 04-client-question-sent.png | no differences | — | — |
| 05-client-attachment.png | no differences | — | — |
| 06-client-review.png | no differences | — | — |
| 07-client-thanks.png | accepted | the thanks screen is not built: out of scope in ui-inventory.md [Q17]; after sending the client returns to the link page | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 08-client-states.png | accepted | load error says the draft is "kept on the Hub" (spec) instead of "on this device"; no "write to Anna Petrova" hint (author unknown when loading fails); "all answered" state out of scope | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 09-dev-login.png | no differences | — | — |
| 10-dev-projects.png | accepted | no "Repository" column (the API has no repository field; repository settings are out of scope [Q6]) | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 11-dev-new-project.png | no differences | — | — |
| 12-dev-project.png | accepted | no repository URL under the project name (no data) | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 13-dev-change.png | accepted | no "· из clarifications.md" source of the repository answer and no file chips on question cards; file rows lack "· к Q5" (no such data in the API) | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 14-dev-new-link.png | no differences | — | — |
| 15-dev-project-settings.png | accepted | no repository URL; masked token shows "…3f9a" without the `hub_live_` prefix and without the "Created … · used …" line (spec: last 4 characters only; no such data) | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 16-dev-states.png | no differences | — | — |
| 17-admin-users.png | no differences | — | — |
| 18-admin-user.png | no differences | — | — |
| 19-admin-add-user.png | no differences | — | — |
| 20-admin-teams.png | no differences | — | — |
| 21-admin-team.png | no differences | — | — |
| 22-admin-projects.png | accepted | "Изменить" wraps under the "Виден только администраторам" badge at 1280 px (on one line the last column overflows the table) | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 23-admin-project.png | accepted | no repository URL under the project name (no data) | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
| 24-admin-links.png | no differences | — | — |
| 25-admin-audit.png | accepted | event texts follow the spec scenario "Event texts" and are gender-neutral in Russian ("Добавил(а)"), names not inflected | accepted by the developer: "принимаю все, причина: данных нет в API или так в спецификации" (2026-12-17) |
