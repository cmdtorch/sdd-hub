# Spec Delta

## Purpose

The page a client opens by a link, without registration, to read and answer the chosen questions, keep a draft, send the answers to the team, and view the attached materials.

## ADDED Requirements

### Requirement: Link page
The link page SHALL show the project name, the link name, its author and creation date, the progress ("Answered N of M" before the first send, "Sent N of M" after it), an estimate of about one minute per question, the open-until date, the "Materials" list and the "All questions" list with each question's state.

#### Scenario: Link page before sending
- **WHEN** a client opens a link of 7 questions with 1 draft answer
- **THEN** the page shows the project name, the link name, "Sent by Anna Petrova · 12 December", "Answered 1 of 7", "≈ 7 min", "Link open until 19 December" and "Continue from question 2"

#### Scenario: Continue from the first unanswered question
- **WHEN** questions 1 and 2 have answers and 3 has none
- **THEN** the button reads "Continue from question 3" and opens question 3

#### Scenario: Link page after sending
- **WHEN** the client has sent 5 of 7 answers
- **THEN** the page shows "Sent 5 of 7", says that while the link is open every change goes to the team at once, and offers "Answer the remaining 2"

#### Scenario: Question list opens a question
- **WHEN** the client presses question 4 in "All questions"
- **THEN** the card of question 4 opens

### Requirement: Question card
A question card SHALL show "Question k of M", the round label ("General question" for Main, "Technical question" for Technical, "Clarification" for Apply and others), the question text without "(select all that apply)", its "Why we ask" text when present, the hint "Choose one option" or "Choose all that apply", the options, "Back", and "Skip" or "Next".

#### Scenario: Multiple choice card
- **WHEN** question 2 is a multiple-choice Main question with a why text
- **THEN** the card shows "Question 2 of 7", "General question", the text without "(select all that apply)", "Why we ask", "Choose all that apply" and check boxes

#### Scenario: Single choice card
- **WHEN** question 3 is a single-choice question
- **THEN** the card shows "Choose one option" and choosing B unselects A

#### Scenario: Skip an unanswered question
- **WHEN** the client presses "Skip" on question 2 without an answer
- **THEN** question 3 opens and question 2 stays unanswered

#### Scenario: Back and all questions
- **WHEN** the client presses "Back" on question 3
- **THEN** question 2 opens
- **AND** "All questions" at the top opens the link page

#### Scenario: Last question leads to review
- **WHEN** the client presses "Next" on the last question
- **THEN** the review page opens

### Requirement: Kinds of answers
A client SHALL answer with one option, several options for a multiple-choice question, or "Other" with a text that is required for the answer to count, and SHALL add an optional note to any answer.

#### Scenario: Other with text
- **WHEN** the client chooses "Other" and types "Finance director"
- **THEN** the answer holds X with the text "Finance director"

#### Scenario: Other without text
- **WHEN** the client chooses only "Other" and leaves its text empty
- **THEN** the question counts as unanswered and the field asks for the text

#### Scenario: Note added
- **WHEN** the client presses "Add a note to the answer" and types "Only for paid invoices"
- **THEN** the note is kept with the answer

### Requirement: Team answer to confirm
When a question has a repository answer, the card SHALL show "The team already suggested answer <letters>", preselect those options marked "Suggested by the team", and offer "Confirm answer <letters>". The letters are the option letters at the start of the repository answer, separated by commas, before " — "; the text after " — " fills "Other" when X is among them. A recommended option SHALL never be shown to the client.

#### Scenario: Team answer preselected
- **WHEN** question 3 has the repository answer "C"
- **THEN** option C is selected with "Suggested by the team" and the button reads "Confirm answer C"

#### Scenario: Confirming the team answer
- **WHEN** the client presses "Confirm answer C"
- **THEN** the answer of question 3 is C and question 3 counts as answered

#### Scenario: Unconfirmed team answer does not count
- **WHEN** the client leaves question 3 without confirming or changing it
- **THEN** question 3 counts as unanswered and is not sent

#### Scenario: Team answer with Other text
- **WHEN** question 5 has the repository answer "A, X — finance director"
- **THEN** options A and X are preselected and the Other field holds "finance director"

#### Scenario: Team answer without letters
- **WHEN** question 6 has the repository answer "depends on the accountant", which starts with no option letter
- **THEN** the card shows "The team already suggested: depends on the accountant" with no option preselected and no confirm button

#### Scenario: Recommendation hidden
- **WHEN** question 4 recommends B and has no repository answer
- **THEN** no option of question 4 is marked or selected

### Requirement: Draft on the Hub
Before the first send, every answer change SHALL be saved on the Hub as a draft of the link, visible from any device by the same link and never shown to the team or to the kit.

#### Scenario: Draft on another device
- **WHEN** the client answers question 1 on a laptop and opens the same link on a phone
- **THEN** question 1 shows the same answer

#### Scenario: Draft invisible to the team
- **WHEN** the client has a draft answer to question 1
- **THEN** the change page and the kit API show no client answer for question 1

### Requirement: Review and send
The review page SHALL list every question with its answer or "No answer", warn when some questions are unanswered or team answers unconfirmed that the client may send now and come back while the link is open, and offer "Send answers (N of M)" with "Answers will go to <author>". Sending SHALL pass every answered question to the team and return the client to the link page. "Send" SHALL be disabled while no question is answered.

#### Scenario: Partial send
- **WHEN** 5 of 7 questions are answered and the client presses "Send answers (5 of 7)"
- **THEN** the 5 answers appear on the change page and in the kit's pending answers
- **AND** the link page shows "Sent 5 of 7"

#### Scenario: Send disabled without answers
- **WHEN** no question of the link is answered
- **THEN** "Send answers (0 of 7)" is disabled

#### Scenario: Partial send warning
- **WHEN** question 6 is unanswered and question 3 has an unconfirmed team answer
- **THEN** the review page says "One question without an answer and one team answer awaiting your confirmation. You can send now and come back later while the link is open."

#### Scenario: Review item opens its question
- **WHEN** the client presses question 2 on the review page
- **THEN** the card of question 2 opens

#### Scenario: Back to questions
- **WHEN** the client presses "Back to questions"
- **THEN** the link page opens

### Requirement: Changes after the first send
After the first send and while the link is open, each change of an answer, and each new answer, SHALL reach the team at once without a further "Send". A sent answer SHALL be replaced only by another answer, never emptied.

#### Scenario: Edited answer reaches the team
- **WHEN** the client has sent question 1 as C and changes it to A
- **THEN** the change page shows A for question 1 and the kit sees a new pending answer for it

#### Scenario: Sent answer cannot be emptied
- **WHEN** the client unticks the only option of the sent answer of question 1
- **THEN** the card says "A sent answer can be changed but not removed" and the team keeps the sent answer

#### Scenario: Remaining question answered later
- **WHEN** the client has sent 5 of 7 and then answers question 6
- **THEN** question 6 reaches the team at once and the page shows "Sent 6 of 7"

### Requirement: Latest wording
The link SHALL always show the latest uploaded text and options of its questions, keep answers already given unchanged, and drop a question that the latest upload no longer holds.

#### Scenario: Wording updated
- **WHEN** the repository changes the text of question 2 after the link was created
- **THEN** the client sees the new text and the answer already given stays

#### Scenario: Question removed
- **WHEN** an upload no longer holds question 7, which is on the link
- **THEN** the link shows 6 questions and question 7 is gone

#### Scenario: Question switches to single choice
- **WHEN** the client's draft of question 2 holds A and B and an upload makes question 2 single choice
- **THEN** the draft of question 2 is emptied and the card shows "Choose one option"

#### Scenario: Sent answer of a removed question stays for the kit
- **WHEN** the client sent an answer to question 7 that the kit has not pulled, and an upload removes question 7
- **THEN** the answer of question 7 stays in the kit's pending answers

#### Scenario: Removed option leaves the draft
- **WHEN** the client's draft of question 2 holds C and an upload removes option C
- **THEN** the draft of question 2 no longer holds C, and the question counts as unanswered when no option is left

#### Scenario: Sent answer kept when its option is removed
- **WHEN** the client sent C to question 2 and an upload removes option C
- **THEN** the change page still shows the sent answer C for question 2

### Requirement: Materials and viewer
The link page SHALL list the files chosen for the link under "Materials". Pressing one SHALL open a viewer for PDF (pages one under another), PNG, JPG and WebP images and rendered markdown, with "Download" and "Close"; other files are offered for download only. The client SHALL reach no file not chosen for the link.

#### Scenario: PDF opened
- **WHEN** the client presses "Export mockup.pdf" under "Materials"
- **THEN** the viewer shows its pages one under another with "Download" and "Close"

#### Scenario: Markdown rendered
- **WHEN** the client opens "Roles.md"
- **THEN** its headings and lists are shown formatted, not as raw markdown

#### Scenario: File downloaded
- **WHEN** the client presses "Download" in the viewer
- **THEN** the browser downloads the file with its original name and bytes

#### Scenario: Viewer closed
- **WHEN** the client presses "Close"
- **THEN** the link page shows again

#### Scenario: Unchosen file refused
- **WHEN** a request for a file of the change that was not chosen for the link is made with the link's address
- **THEN** the Hub answers `404` and sends no bytes

### Requirement: Client states
The link page SHALL show a loading placeholder with "Loading the questions…", and on a load failure "Could not load the questions" saying that the draft is kept on the Hub, with "Try again".

#### Scenario: Loading
- **WHEN** the questions are loading
- **THEN** the placeholder and "Loading the questions…" are shown

#### Scenario: Load error and retry
- **WHEN** the questions fail to load
- **THEN** the page shows "Could not load the questions" and that the draft answers are kept on the Hub
- **AND** "Try again" loads the questions

### Requirement: Answers closed
A closed link SHALL show "Answers closed" with the link name, the date and why it closed (closed by <name>, expired, change archived, project archived, or the change moved on to writing code), the number of answers sent, and "View my answers", which lists the sent answers read-only. No answer can be changed or sent.

#### Scenario: Closed by a developer
- **WHEN** Anna closed the link on 18 December after 5 of 7 answers were sent
- **THEN** the page shows "Answers closed", "Anna Petrova closed the link «Invoice export: details» on 18 December", "Answers sent: 5 of 7"

#### Scenario: Closed for the coding stage
- **WHEN** the link closed because the change moved on to writing code
- **THEN** the page says "The team has started building, so the answers can no longer be changed."

#### Scenario: Closed after expiry
- **WHEN** the link expired on 19 December
- **THEN** the page says "The link «Invoice export: details» expired on 19 December."

#### Scenario: Closed after the change was archived
- **WHEN** the link closed because its change was archived
- **THEN** the page says "The team finished this work and closed the link."

#### Scenario: Closed after the project was archived
- **WHEN** the link closed because its project was archived
- **THEN** the page says "The project was archived and the link closed."

#### Scenario: Link closes while the client answers
- **WHEN** the link closes while the client has a question card open, and the client then changes an answer or presses "Send"
- **THEN** the page shows "Answers closed" and nothing is saved or sent

#### Scenario: Unknown link address
- **WHEN** someone opens a link address that no link has
- **THEN** the Hub answers `404` with a plain "Page not found" page

#### Scenario: View answers read-only
- **WHEN** the client presses "View my answers"
- **THEN** the 5 sent answers are listed and no option, field or button can change them

#### Scenario: Unsent drafts stay unsent
- **WHEN** the link closes while the client has a draft answer to question 6 that was never sent
- **THEN** question 6 shows no client answer on the change page and in the kit API
- **AND** "View my answers" does not list question 6

#### Scenario: Sending to a closed link refused
- **WHEN** an answer request reaches the Hub for a closed link
- **THEN** it is refused with `409` and nothing changes
