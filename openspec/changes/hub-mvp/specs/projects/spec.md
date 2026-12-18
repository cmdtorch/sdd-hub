# Spec Delta

## Purpose

Projects hold the changes one repository uploads through its token: creating a project, showing its token once, reissuing it, the project list with search, and archiving a project.

## ADDED Requirements

### Requirement: Project list
"My projects" SHALL list the projects the user sees, with a search field that keeps the projects whose name contains the typed text, ignoring case. With no project it SHALL show "No projects yet" with "Create project".

#### Scenario: Search narrows the list
- **WHEN** the user sees Lumen CRM, Mobile Bank Lite and Warehouse Pro and types "lum"
- **THEN** only Lumen CRM is listed

#### Scenario: Search without match
- **WHEN** the user types "zzz"
- **THEN** no project row is listed

#### Scenario: Empty project list
- **WHEN** the user sees no project
- **THEN** the page shows "No projects yet" and "Create project" opens the new project form

#### Scenario: Open a project
- **WHEN** the user presses the row of Lumen CRM
- **THEN** the changes page of Lumen CRM opens

### Requirement: Creating a project
Any signed-in user SHALL create a project with a name of 1 to 100 characters and become its owner. A new project SHALL be open to no team and have no members, so only its owner and the administrators see it until the owner adds members or an administrator opens it to teams.

#### Scenario: Project created by a developer
- **WHEN** Anna, in Billing and Mobile, creates project "Shop App"
- **THEN** Shop App lists Anna as its owner and is open to no team
- **AND** Anna and the administrators see Shop App, Igor from Billing does not

#### Scenario: Empty name refused
- **WHEN** the user presses "Create project" with an empty name
- **THEN** the field shows "Enter a project name" and no project is created

#### Scenario: Cancel creating a project
- **WHEN** the user presses "Cancel" on the new project form
- **THEN** "My projects" opens and no project is created

### Requirement: Project members
The owner of a project and the administrators SHALL add existing Hub users to the project as members and remove them, in the "Members" section of the project settings. A member sees the project like a team member. Other developers see the list but cannot change it.

#### Scenario: Owner adds a member
- **WHEN** Anna, owner of Shop App, adds Igor as a member
- **THEN** Igor sees Shop App in "My projects"
- **AND** the members list shows Igor with "Remove"

#### Scenario: Owner removes a member
- **WHEN** Anna removes Igor from Shop App
- **THEN** Igor no longer sees Shop App unless one of his teams sees it

#### Scenario: Only existing users can be added
- **WHEN** Anna searches the add-member field for "new@mail.com", who is not a Hub user
- **THEN** no user is offered and nothing is added

#### Scenario: Member cannot change the members
- **WHEN** Igor, a member but not the owner, opens the settings of Shop App
- **THEN** the members are listed without "Add member" and "Remove"
- **AND** a request from Igor to add or remove a member is refused with `403`

### Requirement: Token shown once
Right after creation, a page SHALL show the project's full token with a copy button and the kit connection steps (`SDD_HUB_URL` and `SDD_HUB_TOKEN`). After leaving that page the full token SHALL never be shown again; everywhere else it appears masked, its last 4 characters only.

#### Scenario: Token revealed after creation
- **WHEN** Anna creates "Shop App"
- **THEN** the next page shows the full token, a "Copy" button and the lines `export SDD_HUB_URL=<hub address>` and `export SDD_HUB_TOKEN=<the token>`

#### Scenario: Token masked afterwards
- **WHEN** Anna later opens the settings of Shop App
- **THEN** the token is shown as "…" followed by its last 4 characters, and no page or response holds the full token

#### Scenario: Revealed token works for the kit
- **WHEN** the kit sends a request with the token shown on the reveal page
- **THEN** the request is accepted for Shop App

### Requirement: Reissuing the token
Project settings SHALL offer every user who sees the project "Reissue token" after a confirmation; the old token SHALL stop working at once and the new token SHALL be shown once as after creation.

#### Scenario: Token reissued
- **WHEN** a developer who sees the project reissues its token and confirms
- **THEN** the page shows the new full token once
- **AND** a kit request with the old token gets `401`

#### Scenario: Reissue cancelled
- **WHEN** the developer presses "Reissue token" and cancels the confirmation
- **THEN** the old token keeps working

### Requirement: Archiving a project
Project settings SHALL offer every user who sees the project "Archive project" after a confirmation. Archiving SHALL close every open link of the project, keep its changes and answers, mark the project "Archived" in the lists, and refuse new links in it; the kit API SHALL keep accepting the project's token.

#### Scenario: Project archived
- **WHEN** a developer archives Lumen CRM, which has 2 open links, and confirms
- **THEN** both links are closed and their clients see "Answers closed"
- **AND** Lumen CRM is marked "Archived" in "My projects"

#### Scenario: No new links in an archived project
- **WHEN** a developer opens a change of an archived project
- **THEN** "Create link for client" is not offered and a link creation request is refused with `409`

#### Scenario: Archive cancelled
- **WHEN** the developer presses "Archive project" and cancels the confirmation
- **THEN** the project and its links stay as they were

### Requirement: Project page tabs
A project page SHALL have the tabs "Changes" and "Settings", and a breadcrumb "Hub / Projects / <project>" whose parts open their pages.

#### Scenario: Settings tab
- **WHEN** the user presses "Settings" on Lumen CRM
- **THEN** the settings with the masked token, "Reissue token" and "Archive project" open

#### Scenario: Breadcrumb to projects
- **WHEN** the user presses "Projects" in the breadcrumb
- **THEN** "My projects" opens
