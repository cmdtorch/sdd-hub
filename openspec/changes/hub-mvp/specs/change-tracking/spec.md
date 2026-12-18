# Spec Delta

## Purpose

Shows developers the changes the kit uploaded for a project: the list of changes, each change's questions with their repository and client answers and statuses, its files, its states, and the moment the change moves on to writing code.

## ADDED Requirements

### Requirement: Uploads to archived changes and projects
An upload to an archived change SHALL update its files and questions and leave it archived. The first upload of a change into an archived project SHALL create the change as usual; it gets no new links.

#### Scenario: Upload to an archived change
- **WHEN** the kit uploads "add-export" after it was archived, with a new file `notes.md`
- **THEN** the change lists `notes.md` and stays in the "Archived" tab

#### Scenario: First upload into an archived project
- **WHEN** the kit uploads a new change "late-fix" into an archived project
- **THEN** "late-fix" appears in the "Active" tab and "Create link for client" is not offered

### Requirement: List of changes
A project's "Changes" tab SHALL list its changes with name, branch, status (Active or Archived), the number of questions without an answer, its links ("1 open, 1 closed", or "none") and the last upload time, newest upload first, filtered by the tabs "Active", "Archived" and "All", each with its count. "Active" is selected first.

#### Scenario: Active tab
- **WHEN** a project has 3 active and 2 archived changes
- **THEN** the tabs read "Active 3", "Archived 2", "All 5" and the list shows the 3 active changes

#### Scenario: Archived tab
- **WHEN** the user presses "Archived 2"
- **THEN** only the 2 archived changes are listed

#### Scenario: Change row opens the change
- **WHEN** the user presses the row "add-invoice-export"
- **THEN** the change page of add-invoice-export opens

#### Scenario: Loading placeholder
- **WHEN** the changes of a project are still loading
- **THEN** a placeholder with "Getting changes from the repository…" is shown instead of the list

### Requirement: Change page summary
A change page SHALL show the change name, its status, its branch, the time since the last upload, and the counts: total questions; answered (a sent client answer or a non-blank repository answer); without an answer; and awaiting the client (on an open link without a sent client answer).

#### Scenario: Summary counts
- **WHEN** a change has 11 questions: 6 with a client answer, 1 with only a repository answer and on an open link, 1 without any answer on an open link, and 3 without any answer on no link
- **THEN** the counters read 11 total, 7 answered, 4 without an answer and 2 awaiting the client

### Requirement: Question cards
Each question SHALL show number, round, the questions it follows up, text, "Why this is asked", options (marked "recommended", "repository" or "client"), the repository answer, the client answer with send time and note, and one status, the first that applies: "Answered by client" (a sent client answer), "Awaiting confirmation" (on an open link, with a repository answer), "Awaiting client" (on an open link), "Answer in repository", "No answer".

#### Scenario: Client answer shown
- **WHEN** the client sent C to question 1 on 12 Dec at 15:10
- **THEN** the card shows option C marked "client", "Client answer: C — CSV for 1C · sent 12 Dec, 15:10" and the status "Answered by client"

#### Scenario: Client note shown
- **WHEN** the client sent B with the note "If the invoice is paid, use the payment date rate"
- **THEN** the client answer shows the note under the answer

#### Scenario: Statuses of questions
- **WHEN** question 3 has a repository answer and is on an open link without a client answer, question 7 is on an open link without any answer, question 8 has only a repository answer, and question 9 has none and is on no link
- **THEN** their statuses are "Awaiting confirmation", "Awaiting client", "Answer in repository" and "No answer"

#### Scenario: Drafts stay hidden
- **WHEN** the client has an unsent draft answer to question 7
- **THEN** question 7 shows no client answer and its status stays "Awaiting client"

### Requirement: Question filter
The questions SHALL be filtered by the tabs "All", "Unanswered" and "Answered" with their counts. A question is answered when it has a sent client answer or a non-blank repository answer.

#### Scenario: Unanswered filter
- **WHEN** the user presses "Unanswered 4"
- **THEN** only the 4 questions with neither a client answer nor a repository answer are shown

#### Scenario: Answered filter
- **WHEN** the user presses "Answered 7"
- **THEN** only the 7 answered questions are shown

### Requirement: Files of a change
The change page SHALL list the change's files from the latest upload with path, type and size, and for each file the links that show it to the client. Pressing a file SHALL open it in the file viewer; a file whose contents the Hub does not hold yet is listed as "Not uploaded" and does not open.

#### Scenario: File opened
- **WHEN** the developer presses "sources/Export mockup.pdf"
- **THEN** the PDF opens in the viewer

#### Scenario: File shown on a link
- **WHEN** "sources/Roles.md" is attached to link "Invoice export: details"
- **THEN** its row says "Shown to the client in link «Invoice export: details»"

#### Scenario: File not uploaded yet
- **WHEN** the kit listed a file but has not sent its contents
- **THEN** the row says "Not uploaded" and pressing it opens nothing

### Requirement: Links panel of a change
The change page SHALL list the change's links with name, status, "Sent N of M", the open-until date, the last send time and attachment count, the link address with "Copy", "Open as client" and "Close link", and offer "Create link for client".

#### Scenario: Copy link address
- **WHEN** the developer presses "Copy" on an open link
- **THEN** the full link address is copied to the clipboard and "Copied" is shown

#### Scenario: Open as client
- **WHEN** the developer presses "Open as client"
- **THEN** the link page opens as the client sees it, in a preview where nothing can be changed or sent
- **AND** the client's draft is unchanged

#### Scenario: Create link from the change page
- **WHEN** the developer presses "Create link for client" or "+" on the links panel
- **THEN** the new link form of this change opens

### Requirement: Change states
A change page SHALL warn "Last upload from the repository — N days ago" when the last upload is 3 days old or more, show "No questions yet" for a change without questions, and show "All N questions answered" with "Close link" when every question is answered and a link is still open.

#### Scenario: Stale upload warning
- **WHEN** the last upload of a change was 3 days ago
- **THEN** the page shows "Last upload from the repository — 3 days ago" and that the client answers are already in the Hub

#### Scenario: No warning for a recent upload
- **WHEN** the last upload was 2 days and 23 hours ago
- **THEN** no upload warning is shown

#### Scenario: No questions yet
- **WHEN** a change was uploaded without questions
- **THEN** the page shows "No questions yet"

#### Scenario: All questions answered
- **WHEN** all 11 questions are answered and a link is open
- **THEN** the page shows "All 11 questions answered" and "Close link" closes the open links of the change

### Requirement: Coding stage
The first upload of a change whose file list holds `tasks.md` at the top of the change folder SHALL mark the change as moved on to writing code and close every link of the change open at that moment. Links created later stay open as usual. After that moment a question with a client answer sent earlier SHALL not be put on a link.

#### Scenario: Tasks file closes the open links
- **WHEN** change "add-export" has an open link and an upload lists `tasks.md`
- **THEN** the link is closed and its client sees that the change moved on to writing code

#### Scenario: Later link stays open
- **WHEN** the change already moved on to writing code and a developer creates a new link for a new Apply question
- **THEN** the new link is open and the next upload with `tasks.md` does not close it

#### Scenario: Answer sent before coding stays locked
- **WHEN** the change moved on to writing code and question 2 got a client answer before that
- **THEN** the new link form shows question 2 locked with "Unavailable: answered before coding started" and a request that adds it is refused with `409`

#### Scenario: Nested tasks file does not count
- **WHEN** an upload lists only `sources/tasks.md`
- **THEN** the change does not move on to writing code and its links stay open
