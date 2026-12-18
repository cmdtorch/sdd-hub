# Proposal

## Why

A development team needs answers from its client to the clarifying questions of a change, and today they travel by chat and mail and are copied into the repository by hand. The Hub gives the client one link to answer on, without registration, and lets sdd-kit pull the answers back into `clarifications.md` [desc]. Nothing exists yet: this change builds the first version of the website [desc].

## What Changes

- The kit API of the Hub, exactly as the contract version 1 describes it: upload of a change with its files and parsed questions, blob upload with a size limit of 50 MB per file, the state of a change, the pending answers, marking answers as pulled with `synced`, archiving a change, and the errors `401`, `404`, `409`, `413`, `426` [desc][D1][Q15].
- Developer sign-in with GitHub or a one-time link sent by email; both the sign-in link and an invitation are valid 24 hours and once [Q1][Q31]. Only invited people get in; the first administrator is the email address set in the Hub's configuration [Q22][Q23].
- Administration: users invited by email with a role and teams; teams, created and managed only by administrators, that see projects; a developer sees the projects of their teams, the projects they own and the projects they are a member of, an administrator sees every project [Q2][Q41][U17][U19][U20]. Only the administrator from the configuration gives or takes away the administrator role and closes the access of an administrator [Q27][Q42]. Administrators rename and delete teams, close a developer's access to the Hub, see every client link on a "Links" page and the changes of access, projects and links on an "Audit" page [Q28][U21][U18][U24][U25].
- Projects: any developer creates a project and becomes its owner [Q24][Q41]; a new project is seen only by its owner and the administrators until the owner adds existing Hub users as members or an administrator opens it to teams [Q41][Q43][Q44] (narrows [Q24]); only the owner and the administrators change the members [Q45]; its token is shown once on a page right after creation, then only masked [desc][Q4]; every user who sees the project can reissue the token, the old one stops working at once, and archive the project, closing all its links [Q5][Q6][Q39]; the project list has a search [Q6][U10][U15].
- Changes: the list of a project's changes with the tabs Active / Archived / All; a change page with its questions, their repository and client answers and statuses, its files (openable), a filter All / Unanswered / Answered, "Open as client", and a warning when the kit has not uploaded the change for several days [desc][Q7][Q18][U12][U13][U16].
- Client links: a developer creates a named link from chosen questions and chosen files from `sources/`; a question is on at most one open link; a link is open 7 days, until a developer who sees the project closes it, until the change is archived, or until the change moves on to writing code, which the Hub learns from the first upload that contains `tasks.md` [desc][D1][Q8][Q16][Q25][Q26][Q30]. A link keeps working when its author loses access to the project [Q29].
- The client link page: no registration; answers are kept as a draft on the Hub and reach the team only after "Send"; sending part of the questions is allowed; after the first send every change is sent at once while the link is open; drafts never sent when a link closes stay unsent [desc][Q9][Q10][Q40]. Single, multiple and Other answers with an optional note; a team answer already in the repository is shown preselected for the client to confirm; a recommendation is not shown [desc][Q11]. The page always shows the latest wording of a question; a question removed in the repository disappears from the link [Q12]. Chosen files are listed under "Materials" and open in a viewer (PDF, images, markdown) with a download button [desc][Q13][Q14]. States: loading, load error with retry, and "Answers closed" with read-only answers [Q17][U8].
- The whole interface, client and developer pages, in Russian, English and Azerbaijani, with a language switch; the default is the browser's language [Q3][Q20].
- A contract test: start the Hub locally, install sdd-kit 0.10.0 into a temporary project pointed at it, run `node openspec/tooling/bin/hub.mjs upload`, `status` and `pull`, and check that a client answer lands in `clarifications.md` [desc].
- Automated browser tests (E2E) against the real backend started locally on an empty test database [Q19].

Left out of this version: notifications, several organisations, billing [desc]; editing questions in the Hub [Q3]; a repository address on a project, editing a project's name, signing out from the avatar menu [Q6]; "Select all / Clear selection" when creating a link [Q7]; PDF page buttons, zoom and next-file in the viewer [Q14]; the thank-you page, "All answered", "Link not found" [Q17]; "No changes yet" and the error state of developer pages [Q18]; tying a file to a question [Q13].

## Capabilities

### New Capabilities

- `kit-api`: the HTTP API the kit calls, fixed by the Hub API contract version 1: token authentication, upload of changes and blobs, change state, pending answers, pulled answers with `synced`, archive, API version check [desc][D1].
- `developer-access`: sign-in with GitHub or an email link, invitations, the first administrator, the administrator and developer roles, refusal of uninvited people, closing a user's access [Q1][Q2][Q22][Q23][Q27][Q28][Q31].
- `teams`: teams, their members and projects, the projects a developer sees, the admin pages for users, teams and projects [Q2][Q27][Q28][Q41].
- `projects`: creating a project, its owner and members, its token shown once and reissued, the project list with search, archiving a project [desc][Q4][Q5][Q6][Q24][Q39][Q41][Q43][Q44][Q45].
- `change-tracking`: the changes of a project as the kit uploaded them, the change page with questions, answers, statuses and files, its filters and states, the coding-stage signal [desc][Q7][Q18][Q25].
- `client-links`: creating, closing and expiring client links, one open link per question, the effect of archiving, of the coding stage and of lost author access, the admin links page [desc][D1][Q8][Q16][Q26][Q28][Q29][Q30].
- `client-answering`: the client link page, drafts, sending, the kinds of answers, team answers to confirm, latest question wording, materials and the file viewer, the client states [desc][Q9][Q10][Q11][Q12][Q13][Q14][Q17].
- `audit-log`: the record of who changed what in access, projects and links, and its admin page [Q28].
- `localization`: the three interface languages and the language switch [Q3][Q20].

### Modified Capabilities

None: the project has no specs yet [desc].

## Impact

- A new web application in this repository: a backend serving the kit API and the website, a database, a file store for blobs, and the frontend of the client and developer pages [desc][D1].
- Outgoing email for sign-in links and invitations, the only mail the Hub sends [Q1][Q2].
- GitHub sign-in needs an OAuth application registered with GitHub [Q1].
- The project instructions say the client interface is Russian; after this change it is trilingual, so `CLAUDE.md` needs that line updated [Q20].
- `openspec/project-tools` lists `node` for the kit tooling and the contract test [desc].

## Assumptions & Open Questions

- The time estimate on the link page is about one minute per question on the link. [assumption]
- The link page header shows the project name, the link name, its author and the date it was created; there is no separate intro text, since the new link form has no field for one. [assumption]
- "Other" needs a non-empty text before the answer counts as given. [assumption]
- On the client question card the marker "(select all that apply)" is not shown; the card says "Select all that apply" in the interface language instead. [assumption]
- The round of a question is shown to the client as a label: Main as "General question", Technical as "Technical question", Apply as "Clarification". [assumption]
- The warning that the kit has not uploaded a change appears after 3 days without an upload, as on the mockup. [assumption]
- Without page buttons, a PDF in the viewer shows its pages one under another. [assumption]
- Closing a link, archiving a project, deleting a team and closing a user's access each ask for confirmation first. [assumption]
- The load error state says that the draft is kept on the Hub up to the last saved answer, instead of "saved on this device". [assumption]
- The "Answers closed" page names why the link closed: closed by a developer, expired, change archived, or the change moved on to writing code. [assumption]
- Administrators see every project under "My projects" as well. [assumption]
- The kit API checks `X-SDD-Hub-API` before the token, and a missing or non-numeric version header is answered `426` like an old one. [assumption]
- A malformed upload body, blob bytes that do not match their SHA-256, and a blob that no change of the project lists are answered `400`; nothing is stored. [assumption]
- The `missing` list and the stored blobs are per project: a file held only by another project is requested again. [assumption]
- A GitHub sign-in matches a user by any verified email address of the GitHub account. [assumption]
- An email sign-in request for an address that is not a user sends no letter and shows the access-denied message at once. [assumption]
- An expired or used sign-in or invitation link shows "This sign-in link has expired or was already used"; an invited user whose invitation expired signs in by GitHub or a new email link. [assumption]
- The configured administrator can never lose the role or the access; inviting the email of a user whose access was closed restores the access. [assumption]
- A developer opening an admin page or a project they do not see gets "Page not found" (`404`); a developer session lasts 30 days. [assumption]
- A project name has 1 to 100 characters, a link name 1 to 120; the masked token shows its last 4 characters. [assumption]
- An archived project is marked "Archived" in the lists, refuses new links, and its token keeps working for the kit; an archived change refuses new links too. [assumption]
- The changes of a project are listed newest upload first with the "Active" tab selected; a question counts as answered when it has a sent client answer or a non-blank repository answer; the question statuses are "Answered by client", "Awaiting confirmation", "Awaiting client", "Answer in repository" and "No answer". [assumption]
- A listed file whose contents the Hub does not hold yet is shown as "Not uploaded" and does not open. [assumption]
- "Open as client" opens the link page as a preview where nothing can be changed or sent. [assumption]
- Only `tasks.md` at the top of the change folder marks the coding stage. [assumption]
- The viewer shows PDF, PNG, JPG, WebP and markdown; other files are offered for download only. [assumption]
- A team answer the client neither confirmed nor changed does not count as an answer and is not sent; the preselected options are the letters of the repository answer. [assumption]
- The audit log also records the client's sends (actor "Client by link") and the links the Hub closes by itself (actor "Hub"); the teams of an entry are those at the time of the event. [assumption]
- A team answer is preselected from the option letters at the start of the repository answer (comma-separated, before " — "); the text after " — " fills Other; an answer without such letters is shown as text with nothing preselected. [assumption]
- After an upload removes an option, the client's draft loses that letter, while a sent answer stays as sent; a sent, unpulled answer of a removed question stays pending for the kit. [assumption]
- After "Send" the client returns to the link page; "Send" is disabled while nothing is answered; a link that closes while the client answers shows "Answers closed" at the next action. [assumption]
- A sent answer can be replaced by another answer but never emptied, since the API has no way to withdraw an answer; when an upload switches a question to single choice, a draft with several letters is emptied. [assumption]
- Two projects may share a name. [assumption]
- A mistyped link address gets a plain "Page not found" (`404`). [assumption]
- After the coding stage, a question with a client answer sent before it cannot be put on a new link, so that answer stays locked. [assumption]
- An upload to an archived change updates it and leaves it archived; a first upload into an archived project creates the change without links. [assumption]
- "All links" on a user's or a project's admin page opens the Links page filtered to that author or project, with a removable filter. [assumption]
- When the browser prefers none of the three languages the Hub uses English; the chosen language is remembered in the browser; a sign-in letter uses the language of the page it was requested from, an invitation the language of the inviting administrator. [assumption]
