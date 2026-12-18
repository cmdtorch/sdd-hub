# Clarifications — hub-mvp

Depth: medium
Answer mode: chat

## Sources

- [desc] Developer description: "Build the MVP of the Hub website: clients answer clarifying questions of a
development team by one link, and the sdd-kit pulls the answers back into the
repository. Scope: (1) the kit API of hub-api.md exactly as written; (2) developer
side: login, projects with a token shown once, changes with their questions and
files, creating a link from chosen questions and chosen attachments from sources/
(a question is in at most one open link), closing a link; (3) client side: the link
page without registration, answers saved as a draft and visible to the team only
after "Send", then every change sent at once while the link is open; single,
multiple and Other answers with an optional note; a team answer shown preselected
for the client to confirm; viewing attached PDFs, images and markdown. Out of
scope: notifications, several organisations, billing. Also add a contract test:
start the Hub locally, install sdd-kit 0.10.0 into a temporary project pointed at
it, and run `node openspec/tooling/bin/hub.mjs upload`, `status`, `pull` against
it, checking that a client answer lands in clarifications.md."
- [D1] Hub API contract (API version 1), copy from sdd-kit — `sources/hub-api.md`
- [U1] Screenshot: client link page, draft — `sources/ui/01-client-link.png`
- [U2] Screenshot: client link page, after sending — `sources/ui/02-client-link-sent.png`
- [U3] Screenshot: client question card, draft — `sources/ui/03-client-question.png`
- [U4] Screenshot: client question card, after sending, with a team answer — `sources/ui/04-client-question-sent.png`
- [U5] Screenshot: client attachment viewer — `sources/ui/05-client-attachment.png`
- [U6] Screenshot: client review and send — `sources/ui/06-client-review.png`
- [U7] Screenshot: client thank-you page — `sources/ui/07-client-thanks.png`
- [U8] Screenshot: client link page states (loading, error, closed, all answered) — `sources/ui/08-client-states.png`
- [U9] Screenshot: developer sign-in — `sources/ui/09-dev-login.png`
- [U10] Screenshot: developer project list — `sources/ui/10-dev-projects.png`
- [U11] Screenshot: developer new project — `sources/ui/11-dev-new-project.png`
- [U12] Screenshot: developer project, changes tab — `sources/ui/12-dev-project.png`
- [U13] Screenshot: developer change page — `sources/ui/13-dev-change.png`
- [U14] Screenshot: developer new client link — `sources/ui/14-dev-new-link.png`
- [U15] Screenshot: developer project settings — `sources/ui/15-dev-project-settings.png`
- [U16] Screenshot: developer page states (empty, loading, stale upload, no questions, all answered, no changes) — `sources/ui/16-dev-states.png`
- [U17] Screenshot: admin user list — `sources/ui/17-admin-users.png`
- [U18] Screenshot: admin user card — `sources/ui/18-admin-user.png`
- [U19] Screenshot: admin add user — `sources/ui/19-admin-add-user.png`
- [U20] Screenshot: admin team list — `sources/ui/20-admin-teams.png`
- [U21] Screenshot: admin team card — `sources/ui/21-admin-team.png`
- [U22] Screenshot: admin project list — `sources/ui/22-admin-projects.png`
- [U23] Screenshot: admin project card — `sources/ui/23-admin-project.png`
- [U24] Screenshot: admin client links — `sources/ui/24-admin-links.png`
- [U25] Screenshot: admin audit log — `sources/ui/25-admin-audit.png`

## Main round

### Q1. How do developers sign in to the Hub?
Why this is asked: the sign-in mockup offers both "Continue with GitHub" and "Get a sign-in link by email"; this decides which sign-in methods the specs cover, and the email option needs the Hub to send email although notifications are out of scope.
- A. Both: GitHub and a one-time sign-in link sent by email
- B. GitHub only
- C. Email sign-in link only
- D. Not yet defined
- X. Other (please specify)

Recommended: A — the sign-in mockup shows both methods

[Answer]: A

### Q2. Who may sign in as a developer, and which projects does each developer see?
Why this is asked: there is one organisation (several organisations are out of scope), but the description does not say who gets in; this decides the access rule for every developer page and for project tokens.
- A. Anyone who signs in; every developer sees and manages every project
- B. Only accounts on an allow-list set in the Hub's configuration; every allowed developer sees every project
- C. Anyone who signs in; each developer sees only the projects they created
- D. Not yet defined
- X. Other (please specify)

[Answer]: X — будет главный админ который может создавать или приглашать других рзрабов, будут команды которым можно давать рзраешения видеть какие то проекты, один разраб может быть в нескольких проектах. Все есть в дизайне но скриншоты админ части не прилагал, можешь по ссылке проверить

### Q3. Besides notifications, several organisations and billing, what else is deliberately left out of this first version? (select all that apply)
Why this is asked: this sets the scope boundary of the change; a selected item gets no requirement and no screen.
- A. Inviting and removing developers, and developer roles, inside the Hub
- B. Editing questions in the Hub (questions change only through the repository)
- C. Deleting projects, changes or links (only archiving and closing)
- D. A client interface in any language other than Russian
- E. None of these: only the three items already named are left out
- X. Other (please specify)

[Answer]: B — языки англ, азерб, русс для интерфейса

### Q4. Where does the developer see the project token the one time it is shown?
Why this is asked: the description says the token is shown once, but no mockup shows that moment; this decides the screen and rule for revealing the token.
- A. Right after "Create project", a page shows the full token with a copy button and the kit connection steps; afterwards only the masked token (e.g. `hub_live_••••3f9a`) is shown
- B. In a dialog over the project page after creation, closed by the developer; afterwards only the masked token
- C. Not yet defined
- X. Other (please specify)

Recommended: A — the project settings mockup says the full token is shown only once, at issue, and shows the masked form and the connection steps

[Answer]: A

### Q5. The project settings mockup has a "Reissue token" button. Is it part of this version, and what happens to the old token?
Why this is asked: this decides whether a lost token can be replaced and whether a kit using the old token stops working at once.
- A. Built: the old token stops working immediately, the new one is shown once
- B. Built: the old token keeps working for 24 hours, the new one is shown once
- C. Not in this version
- D. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q6. Which of these project-level features shown on the mockups are built now? Unselected ones are left out of this version. (select all that apply)
Why this is asked: no requirement names these elements; each selected one gets its own behaviour in the specs.
- A. Search on the project list
- B. An optional repository address on a project (shown in the list; the Hub never contacts the repository)
- C. Editing the project's name and repository address in project settings
- D. Archiving a project from its settings (all its links close, answers are kept)
- E. Signing out from the avatar menu in the top right corner
- F. None of these
- X. Other (please specify)

[Answer]: A, D

### Q7. Which of these change-level features shown on the mockups are built now? Unselected ones are left out of this version. (select all that apply)
Why this is asked: no requirement names these elements; each selected one gets its own behaviour in the specs.
- A. Tabs "Active / Archived / All" above the list of changes of a project
- B. Tabs "All / Unanswered / Answered" above the questions of a change
- C. "Open as client": the developer opens the link page exactly as the client sees it
- D. Opening a file of the change (proposal, sources, screenshots) from the "Change files" list
- E. "Select all available" and "Clear selection" buttons when creating a link
- F. None of these
- X. Other (please specify)

[Answer]: A, B, C, D

### Q8. How long does a client link stay open?
Why this is asked: the mockups show "Open for 7 days — until 19 December" and "Link open until 19 December"; this decides whether links close by themselves and what the client sees after that date.
- A. Always 7 days from creation, then it closes by itself like a link closed by the developer
- B. The developer picks the period when creating the link (default 7 days)
- C. No expiry: a link is open until the developer closes it
- D. Not yet defined
- X. Other (please specify)

Recommended: A — the new link mockup shows a fixed "Open for 7 days" with no field to change it

[Answer]: A

### Q9. Where is the client's unsent draft kept?
Why this is asked: the link page says the client "can stop and come back by the same link", while the error state says the draft "is saved on this device"; this decides whether a draft survives a switch to another device and whether the Hub stores unsent answers.
- A. On the Hub: the draft follows the link to any device, but the team never sees it until "Send"
- B. Only in the client's browser on this device
- C. Both: on the Hub, plus a copy in the browser so nothing is lost while offline
- D. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q10. May the client press "Send" while some questions are still unanswered, or a team answer is still unconfirmed?
Why this is asked: this decides whether a partial send is allowed and what the review page warns about.
- A. Yes: the answered questions are sent; the rest stay open on the link and can be answered later while the link is open
- B. No: "Send" is available only when every question on the link has an answer
- C. Not yet defined
- X. Other (please specify)

Recommended: A — the review mockup shows "Send answers (5 of 7)" with the note "You can send now and come back later while the link is open"

[Answer]: A

### Q11. Does the client see the option the team recommends for a question?
Why this is asked: a question can carry a recommended option, and the client mockups show only the team's answer, preselected; this decides what the question card shows.
- A. No: the client sees only the team's existing answer, preselected for confirmation; a recommendation stays internal
- B. Yes: the recommended option is marked "Recommended by the team" but not preselected
- C. Yes: the recommended option is preselected for confirmation like a team answer
- D. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q12. A question is already on an open link, and the developer's repository then changes its wording or options, or removes it. What does the client see?
Why this is asked: each new upload from the repository replaces the questions of the change; this decides whether the link follows the latest version and what happens to an answer the client already gave.
- A. The link always shows the latest wording; an answer already given is kept as it is; a removed question disappears from the link
- B. The link keeps the wording from the moment it was created until it is closed
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q13. How does the Hub know which attached file belongs to which question?
Why this is asked: the new link mockup says a file that belongs to questions is shown in their cards and other files under "Materials"; the description does not say how a file is tied to a question.
- A. Automatically: the file's path (e.g. `sources/Макет выгрузки.pdf`) is mentioned in the question text or its "Why this is asked" line
- B. The developer ties each chosen file to questions while creating the link
- C. No tie: every chosen file is shown under "Materials" on the link page
- D. Not yet defined
- X. Other (please specify)

[Answer]: C

### Q14. Which controls does the client's file viewer have, besides closing it? Unselected ones are left out of this version. (select all that apply)
Why this is asked: the viewer mockup shows a PDF with several controls, and the description says only "viewing attached PDFs, images and markdown".
- A. Previous / next page of a PDF
- B. Zoom in / zoom out
- C. Download the file
- D. Go to the next attached file ("File 1 of 3 →")
- E. None of these
- X. Other (please specify)

[Answer]: C

### Q15. What is the largest single file the Hub accepts from the repository?
Why this is asked: a larger file is refused and the kit reports it as refused; this decides the limit and how much storage attachments can take.
- A. 10 MB
- B. 25 MB
- C. 50 MB
- D. Not yet defined
- X. Other (please specify)

[Answer]: C

### Q16. When the developer archives a change in the repository, what happens to its links that are still open?
Why this is asked: the kit tells the Hub that the change is archived, and the API leaves the links to the Hub; this decides whether a client can still answer an archived change.
- A. They close at once; the client sees the "Answers closed" page and the answers are kept
- B. They stay open until the developer closes them or they expire
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q17. Which client-side states are built now? Unselected ones are left out of this version. (select all that apply)
Why this is asked: the mockups show these states but no requirement names them; each selected one gets its own behaviour in the specs.
- A. A loading placeholder while the questions load
- B. "Could not load the questions" with a "Try again" button
- C. "Answers closed" after the link is closed, with "View my answers" (read only)
- D. "All answered (link still open)" with a list of answers and "Change answer"
- E. "Thank you, answers sent" after sending, with "Answer the remaining" and "Back to the questions"
- F. "Link not found" for a mistyped or unknown link (not on the mockups)
- G. None of these
- X. Other (please specify)

[Answer]: A, B, C — Один момент. Если уже этап вопроса и ответов закрыта то менят ответы нельзя так как у разработчика уже наверное началось написание кода и ответы уже нельзя менять, но до этого да менять можно. Так же учти что если мы тут новые UI элементы определили которые надо теперь в дизайне сделать то в конце дай список я дам дизайнеру ИИ который их сделает.

### Q18. Which developer-side states are built now? Unselected ones are left out of this version. (select all that apply)
Why this is asked: the mockups show these states but no requirement names them; each selected one gets its own behaviour in the specs.
- A. "No projects yet" with a "Create project" button
- B. A loading placeholder while a project loads
- C. A warning on a change that the kit has not uploaded it for several days
- D. A change with no questions yet, and "All questions answered" with a "Close link" button
- E. A project with no changes yet ("kit not connected") with the connection steps and "Open settings"
- F. An error message with a retry when a developer page fails to load (not on the mockups)
- G. None of these
- X. Other (please specify)

[Answer]: A, B, C, D

### Q19. Should this change get automated tests that click through the web interface in a browser, and against what?
Why this is asked: decides whether an E2E stage runs after the implementation; E2E checks only that the web pages and the real backend work together, everything else is tested below the interface.
- A. Yes, against the real backend started locally on an empty test database
- B. Yes, against stubbed backend responses
- C. No, not needed for this change
- D. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q20. Which parts of the Hub get the three interface languages (English, Azerbaijani, Russian), and how is the language chosen? (follow-up to Q3)
Why this is asked: in the question about what is left out you wrote "языки англ, азерб, русс для интерфейса", while the project instructions say the client-facing interface is in Russian and every mockup is in Russian; this decides which pages need translations and the rule that picks the language.
- A. Both the client link page and the developer pages; each person switches the language themselves, the default comes from the browser language
- B. Both; the developer sets the language of each client link when creating it, developers pick their own language
- C. Only the client link page gets three languages; the developer pages stay in Russian
- D. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q21. Until when may the client change an answer already sent? (follow-up to Q17)
Why this is asked: in the question about client states you wrote "если уже этап вопроса и ответов закрыта то менять ответы нельзя ... но до этого да менять можно"; the Hub sees two moments that could mean "the stage is closed", and this decides when an answer becomes read-only for the client.
- A. Until the link closes (by the developer, after 7 days, or when the change is archived); after that every answer is read-only
- B. Until the kit has pulled that answer into the repository; from then on that one answer is read-only for the client, even while the link is open
- C. Not yet defined
- X. Other (please specify)

[Answer]: X — Пока этот change в репе не перешел на этап написания кода.

### Q22. Who becomes the first administrator of a new Hub installation? (follow-up to Q2)
Why this is asked: you wrote that there will be a main administrator who creates or invites other developers; someone must hold that role before anyone can be invited.
- A. The email address set in the Hub's configuration at installation becomes the first administrator when it signs in
- B. The first person who signs in becomes the administrator
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q23. Someone signs in with GitHub or email without having been invited. What happens? (follow-up to Q2)
Why this is asked: sign-in offers GitHub and an email link to everyone, while developers are added by an administrator; this decides whether the Hub admits strangers.
- A. Refused: "You have no access to the Hub, ask an administrator"; only invited addresses get in
- B. Admitted as a developer with no teams, so they see no project until an administrator adds them to a team
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q24. May a developer who is not an administrator create a project, and who sees it then? (follow-up to Q2)
Why this is asked: the project list mockup offers "New project" to a developer, while the admin design says a project outside every team is seen only by administrators; this decides the permission to create projects and the visibility of a new one.
- A. Yes; the new project is opened to every team of its creator, so the creator keeps seeing it
- B. Yes; the new project is seen only by its creator and the administrators until an administrator opens it to a team
- C. No; only administrators create projects
- D. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q25. How does the Hub learn that a change has moved on to writing code? (follow-up to Q21)
Why this is asked: you wrote that the client may change a sent answer "пока этот change в репе не перешел на этап написания кода"; the repository sends the Hub only the change's files and questions, never its stage, so this decides the signal that locks the answers.
- A. Automatically: the first upload of the change that contains its task list (`tasks.md`, written when planning ends and coding can start)
- B. A developer presses "Coding started" on the change page in the Hub
- C. Not yet defined
- X. Other (please specify)

Recommended: A — the upload of a change lists every file of the change folder (API contract), so the task list shows up in the Hub without any new step

[Answer]: A

### Q26. When a change has moved on to writing code, what happens to its open links? (follow-up to Q21)
Why this is asked: during coding the team can still add questions (the "Apply" round); this decides whether the client can still answer those and what happens to the answers already sent.
- A. Open links stay open: answers already sent become read-only, unanswered questions and new questions can still be answered
- B. Every open link of the change closes; new questions go on a new link
- C. Not yet defined
- X. Other (please specify)

[Answer]: B

### Q27. Who may give or take away the administrator role? (follow-up to Q2)
Why this is asked: you wrote that there will be a main administrator; the admin screens let an administrator pick the role "Developer" or "Administrator" for any user and show two administrators; this decides the permission rule for the role.
- A. Any administrator may make any user an administrator or a developer; the administrator from the configuration cannot lose the role
- B. Only the administrator from the configuration may give or take away the administrator role; other administrators manage teams, users and projects
- C. There is only one administrator; the role choice is not built
- D. Not yet defined
- X. Other (please specify)

[Answer]: B

### Q28. Which of these admin features shown on the mockups are built now? Unselected ones are left out of this version. (select all that apply)
Why this is asked: your answer about access names inviting developers, teams and project permissions; these elements go beyond it, and each selected one gets its own behaviour in the specs.
- A. Renaming and deleting a team
- B. "Close access to the Hub" on a user's card: the user can no longer sign in
- C. The admin "Links" page: every client link of the Hub, with a team filter and "only open"; and the "All links" links on user and project cards that lead to it
- D. The "Audit" page: who changed what in access, projects and links, with a team filter
- E. None of these
- X. Other (please specify)

[Answer]: A, B, C, D

### Q29. The author of an open client link loses access to its project (removed from a team, the team loses the project, or the author's access to the Hub is closed). What happens to the link? (follow-up to Q2)
Why this is asked: this decides whether a client can keep answering after a change in team access.
- A. The link keeps working for the client; the answers reach the project as usual
- B. The link closes at once
- C. Not yet defined
- X. Other (please specify)

Recommended: A — the admin user, links and project screens say "an open link keeps working even if its author lost access to the project"

[Answer]: A

### Q30. Inside a project, who may close a client link? (follow-up to Q2)
Why this is asked: several developers see one project through their teams; this decides the permission to close a link created by a colleague.
- A. Every developer who sees the project, and the administrators
- B. Only the link's author and the administrators
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q31. How long are a sign-in link sent by email and an invitation valid? (follow-up to Q1)
Why this is asked: both give access to the Hub by a link in a letter; this decides how long such a link can be used.
- A. Sign-in link: 15 minutes, one use; invitation: 7 days, one use
- B. Both: 24 hours, one use
- C. Not yet defined
- X. Other (please specify)

[Answer]: B

## Technical round

### Q32. Which technology stack is the Hub built on?
Why this is asked: the repository has no code yet; this decides the project layout, the test commands and every task of the implementation.
- A. TypeScript everywhere: Next.js for the pages and the API in one application
- B. TypeScript everywhere: a Node backend (Fastify) and a separate React single-page frontend (Vite), in one repository
- C. Python backend (FastAPI) and a React frontend (Vite), in one repository
- D. Not yet defined
- X. Other (please specify)

[Answer]: C

### Q33. Which database keeps the Hub's data?
Why this is asked: this decides the data model, migrations and what the E2E tests start.
- A. PostgreSQL
- B. SQLite in a file next to the application
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q34. Where are the uploaded files (blobs) stored?
Why this is asked: files up to 50 MB each are uploaded from every project; this decides the storage component and its configuration.
- A. On the server's disk, in a folder set in the configuration
- B. In an S3-compatible object store
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q35. How does the Hub send its emails (sign-in links and invitations)?
Why this is asked: email is needed for sign-in and invitations; this decides the integration and its configuration.
- A. Through an SMTP server set in the configuration
- B. Through a mail service API (for example Resend or Postmark)
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q36. How is the Hub run on the server?
Why this is asked: this decides the build and run setup, and whether `docker` joins the project's tool list.
- A. A Docker image, started with Docker Compose together with its database
- B. On a hosting platform without Docker (the platform builds from the repository)
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q37. What happens to a stored file that no change of its project lists any more?
Why this is asked: each upload replaces the file list of a change and files are shared across the project's changes; this decides how long such files take storage.
- A. Kept forever
- B. Deleted 30 days after the last change that listed it stopped listing it
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q38. How long are the audit log entries kept?
Why this is asked: the audit log records every change of access, projects and links; this decides whether old entries are removed.
- A. Forever
- B. One year, then removed
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q39. Who may reissue a project's token and archive a project? (follow-up to Q5, Q6)
Why this is asked: both actions break things for everybody on the project (the kit stops working until the new token is set; every open link closes); this decides the permission rule for the two buttons in project settings.
- A. Every developer who sees the project, and the administrators
- B. Only administrators
- C. Only the project's creator and the administrators
- D. Not yet defined
- X. Other (please specify)

Recommended: A — the settings mockup shows both buttons on a developer's page (avatar "АП", Anna Petrova, a Developer on the admin users mockup)

[Answer]: A

### Q40. A link closes (by a developer, after 7 days, archive or the coding stage) while the client still has draft answers that were never sent. What happens to them? (follow-up to Q9)
Why this is asked: a draft is stored on the Hub but the team sees only sent answers; this decides whether unsent answers are lost to the team when a link closes.
- A. They stay unsent: the team never sees them, the client sees only the sent answers under "View my answers"
- B. They are sent automatically at the moment the link closes
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q41. A developer who is in no team creates a project. Who sees it? (follow-up to Q24)
Why this is asked: a new project is opened to the teams of its creator; with no team the creator would lose the project at once; this decides the visibility rule for that case.
- A. The creator always sees the projects they created, besides the administrators
- B. Only the administrators, until an administrator opens it to a team
- C. A developer in no team cannot create projects
- D. Not yet defined
- X. Other (please specify)

[Answer]: X — Only creator and admins. For every project need add owner, that is man how create that project and he can invite developers. Teams can be created and manged only by admin

### Q42. May an administrator other than the one from the configuration close the access of another administrator? (follow-up to Q27, Q28)
Why this is asked: only the configured administrator gives or takes away the administrator role; closing access also takes away what an administrator can do; this decides the permission rule for "Close access" on an administrator's page.
- A. No: only the configured administrator closes an administrator's access; other administrators close the access of developers
- B. Yes: any administrator closes the access of any user except the configured administrator
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q43. In Q41 you wrote that a project has an owner, its creator, who "can invite developers". What does the owner's invitation do? (follow-up to Q41)
Why this is asked: today a developer sees a project only through a team, and teams are managed only by administrators; this decides whether a project gets its own list of members besides its teams, and who can be added to it.
- A. The owner adds people who are already Hub users to the project; they see it besides the teams
- B. The owner invites any email: an existing user gets the project at once, a new address gets an invitation to the Hub as a Developer and sees this project
- C. Not yet defined
- X. Other (please specify)

[Answer]: A

### Q44. Does the owner rule of Q41 change what happens when a developer who is in teams creates a project? (follow-up to Q24, Q41)
Why this is asked: in Q24 a new project opens at once to every team of its creator; in Q41 a project without teams is seen by its owner and the administrators; this decides who sees a new project.
- A. No: a new project still opens to every team of its creator; the owner and the administrators always see it too
- B. Yes: every new project is seen only by its owner and the administrators, until the owner invites developers or an administrator opens it to teams
- C. Not yet defined
- X. Other (please specify)

[Answer]: B

### Q45. Besides the owner and the administrators, who may invite developers to a project and remove them? (follow-up to Q41)
Why this is asked: this decides the permission rule for the project's member list.
- A. Only the owner and the administrators
- B. Every developer who sees the project
- C. Not yet defined
- X. Other (please specify)

[Answer]: A


## Apply round

### Q46. Docker is not available in the environment where apply runs, so the start check, PostgreSQL 16 and Mailpit from `docker compose` cannot run. How should the application and its tests run?
Why this is asked: the design and the verification plan start PostgreSQL, Mailpit and the stack with Docker Compose.
- A. Install Docker and keep the plan
- B. Run without Docker: start the application directly and use an existing PostgreSQL server
- C. Skip the checks that need the stack
- X. Other (please specify)

[Answer]: B — run the application directly (no Docker) and use the PostgreSQL server `db:5432` of the orca2 stack (PostgreSQL 15, user `dev`, password in the git-ignored `.env.local`), with new databases `sdd-hub` (application) and `sdd-hub-test` (tests). (developer, 2026-12-17)
