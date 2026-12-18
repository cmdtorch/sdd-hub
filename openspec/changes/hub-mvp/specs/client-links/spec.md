# Spec Delta

## Purpose

Client links give a client access, without registration, to chosen questions and files of one change: creating them, the one-open-link rule, closing and expiry, and the administrators' list of all links.

## ADDED Requirements

### Requirement: Creating a link
A developer who sees the project SHALL create a link on an active change of a non-archived project with a name of 1 to 120 characters, at least one question, and any files whose path starts with `sources/`. The link SHALL get an unguessable address, be open 7 days from creation, and be shown on the change page.

#### Scenario: Link created
- **WHEN** Anna names a link "Logo and export size", ticks questions 9, 10 and 11 and no file, and presses "Create link"
- **THEN** the change page lists "Logo and export size", open until 7 days later, with its address and "Sent 0 of 3"

#### Scenario: Name required
- **WHEN** Anna presses "Create link" with an empty name
- **THEN** the form shows "Enter a link name" and no link is created

#### Scenario: Question required
- **WHEN** Anna presses "Create link" with no question ticked
- **THEN** the form shows "Choose at least one question" and no link is created

#### Scenario: Only sources files offered
- **WHEN** the change lists `proposal.md`, `sources/Export mockup.pdf` and `sources/ui/1C settings.png`
- **THEN** the attachments list offers only the two `sources/` files

#### Scenario: Summary of what the client sees
- **WHEN** Anna ticks 3 questions and 1 file
- **THEN** the "Client will see" panel shows the link name, "Sent by Anna Petrova", "3 questions · ≈ 3 min", "Attachments: 1" and "Open 7 days — until <date>"

#### Scenario: Cancel creating a link
- **WHEN** Anna presses "Cancel"
- **THEN** the change page opens and no link is created

#### Scenario: No link on an archived change
- **WHEN** a developer opens an archived change
- **THEN** "Create link for client" is not offered and a link creation request is refused with `409`

### Requirement: One open link per question
A question SHALL be on at most one open link. In the new link form a question on another open link SHALL be shown locked with "Unavailable: already in open link «<name>»" and cannot be ticked; a request that adds it anyway SHALL be refused with `409` and create nothing.

#### Scenario: Locked question shown
- **WHEN** question 1 is on the open link "Invoice export: details"
- **THEN** the form shows question 1 locked with "Unavailable: already in open link «Invoice export: details»"

#### Scenario: Conflicting request refused
- **WHEN** two developers create links with question 9 at the same time
- **THEN** one link is created and the other request is answered `409` with no link created

#### Scenario: Question free again after close
- **WHEN** the link holding question 1 is closed
- **THEN** question 1 can be ticked on a new link

#### Scenario: Team answer hint
- **WHEN** question 8 has a repository answer
- **THEN** the form says under question 8 that the client will see the team's answer preselected and may confirm it or choose another

### Requirement: Closing a link
Every developer who sees the project, and every administrator, SHALL close an open link after a confirmation. A closed link SHALL never reopen; its sent answers stay.

#### Scenario: Colleague closes a link
- **WHEN** Igor, who sees Lumen CRM, closes Anna's link and confirms
- **THEN** the link shows "Closed" and its client sees "Answers closed"

#### Scenario: Close cancelled
- **WHEN** Igor presses "Close link" and cancels the confirmation
- **THEN** the link stays open

### Requirement: Automatic closing
A link SHALL close by itself 7 days after creation, when its change is archived, when its change moves on to writing code, or when its project is archived. The Hub SHALL record why each link closed.

#### Scenario: Link expires
- **WHEN** 7 days have passed since the link was created
- **THEN** the link is closed with the reason "expired"

#### Scenario: Link still open before 7 days
- **WHEN** 6 days and 23 hours have passed since the link was created
- **THEN** the link is open

### Requirement: Author losing access
A link SHALL keep working when its author loses access to its project or to the Hub; the answers reach the project as usual.

#### Scenario: Author removed from the team
- **WHEN** Elena is removed from the team that sees "Romashka site" while her link there is open
- **THEN** the client can still answer and send on that link and the answers appear on the change page

### Requirement: Admin links page
The Links page SHALL list every link of the Hub with its name, project and change, the project's teams, its author (marked "no access to project" when the author no longer sees it), its status and "N of M" sent, filtered by team and by "Only open". "All links" on a user's page or a project's admin page SHALL open it filtered to that author or project, shown as a removable filter.

#### Scenario: Team filter
- **WHEN** the administrator picks the team "Warehouse"
- **THEN** only links of projects open to Warehouse are listed

#### Scenario: Only open filter
- **WHEN** the administrator ticks "Only open"
- **THEN** closed links are not listed

#### Scenario: Links of one author
- **WHEN** the administrator presses "All links" on Anna's user page
- **THEN** only Anna's links are listed and a filter "Author: Anna Petrova" can be removed to list all links

#### Scenario: Author without access marked
- **WHEN** Elena no longer sees "Romashka site" and her link there is open
- **THEN** her name in that row has the mark "no access to project" and the status is "Open"
