# Spec Delta

## Purpose

Records who changed what in access, projects and client links, and shows it to administrators on the Audit page, filtered by team.

## ADDED Requirements

### Requirement: Recorded events
The Hub SHALL record, with time and actor, these events: user invited, role changed, teams of a user changed, access closed, team created, renamed or deleted, member added or removed, project created, teams of a project changed, project member added or removed, token reissued, project archived, link created, link closed by a developer, link closed by the Hub (expired, change archived, coding stage, project archived), and answers sent by the client. Entries are kept forever and never edited.

#### Scenario: Member added recorded
- **WHEN** Oleg adds Maria Kim to Warehouse
- **THEN** the Audit page lists "Added Maria Kim to team «Warehouse»" by Oleg Smirnov with the team Warehouse

#### Scenario: Client send recorded
- **WHEN** the client sends 5 of 7 answers on "Invoice export: details" of Lumen CRM
- **THEN** the Audit page lists "Sent answers in «Invoice export: details» — 5 of 7" by "Client by link" with the teams of Lumen CRM

#### Scenario: Event texts
- **WHEN** each kind of event happens once
- **THEN** the entries read: "Invited <user> as <role>", "Made <user> <role>", "Changed the teams of <user> to <teams>", "Closed the access of <user>", "Created team «<team>»", "Renamed team «<old>» to «<new>»", "Deleted team «<team>»", "Added <user> to team «<team>»", "Removed <user> from team «<team>»", "Created project «<project>»", "Opened project <project> to <teams>", "Added <user> to project <project>", "Removed <user> from project <project>", "Reissued the token of project <project>", "Archived project <project>", "Created link «<link>» in <project>", "Closed link «<link>»", "Link «<link>» closed: <reason>" (reason "expired", "change archived", "change moved on to writing code" or "project archived"), "Sent answers in «<link>» — <N> of <M>"

#### Scenario: Automatic close recorded
- **WHEN** a link expires
- **THEN** the Audit page lists that the link closed as expired, by "Hub"

#### Scenario: Token reissue recorded
- **WHEN** Pavel reissues the token of Warehouse Pro
- **THEN** the Audit page lists "Reissued the token of project Warehouse Pro" by Pavel Zaitsev

#### Scenario: Project without teams recorded
- **WHEN** Pavel creates "Internal portal"
- **THEN** the entry reads "Created project «Internal portal»" with "—" as team

### Requirement: Audit page
The Audit page SHALL show the entries newest first with time, actor, event and teams, the teams being those of the event's team or of its project at the time of the event, and SHALL filter by team. Only administrators open it.

#### Scenario: Team filter on audit
- **WHEN** the administrator picks "Mobile"
- **THEN** only entries whose teams include Mobile are listed

#### Scenario: Newest first
- **WHEN** entries were made at 10:05 and 15:02 on the same day
- **THEN** the 15:02 entry is listed above the 10:05 entry
