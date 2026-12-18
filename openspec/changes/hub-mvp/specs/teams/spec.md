# Spec Delta

## Purpose

Teams group developers and the projects they see; the administration pages let administrators manage users, teams and the teams of each project.

## ADDED Requirements

### Requirement: Project visibility through teams
A developer SHALL see exactly the projects they own, the projects they are a member of, and the projects of all their teams; an administrator SHALL see every project. Only administrators create and manage teams. A project page, its changes, files and links SHALL answer `404` to a developer who does not see the project. Changes to teams take effect on the next request.

#### Scenario: Developer sees the union of team projects
- **WHEN** Anna is in "Billing" (Lumen CRM, Romashka site) and "Mobile" (Mobile Bank Lite, Lumen CRM)
- **THEN** "My projects" lists exactly Lumen CRM, Mobile Bank Lite and Romashka site

#### Scenario: Developer without a team sees no project
- **WHEN** Elena is in no team, owns no project and is a member of none
- **THEN** "My projects" lists no project

#### Scenario: Owned and member projects seen without a team
- **WHEN** Elena is in no team, owns "Landing" and is a member of "Shop App"
- **THEN** "My projects" lists exactly Landing and Shop App

#### Scenario: Hidden project answers not found
- **WHEN** Igor, who does not see "Warehouse Pro", opens its project page address
- **THEN** the Hub answers `404` with "Page not found"

#### Scenario: Administrator sees every project
- **WHEN** administrator Oleg, who is in no team, opens "My projects"
- **THEN** every project of the Hub is listed

### Requirement: Administration navigation
Administrators SHALL see an "Administration" section with the pages Users, Teams, Projects, Links and Audit, and a "My projects" link back to the developer pages.

#### Scenario: Admin navigation
- **WHEN** an administrator opens the Users page
- **THEN** the side menu holds Users, Teams, Projects, Links and Audit, and "My projects" in the header opens the project list

### Requirement: Users page
The Users page SHALL list every user with name, email, role, teams, the number of projects they see ("All · N" for administrators) and the last sign-in. A warning SHALL name each developer who sees no project, with an "Add to team" link to that user's page.

#### Scenario: Users listed
- **WHEN** Anna (Developer, Billing and Mobile, 3 projects) exists
- **THEN** her row shows "Anna Petrova", "anna@lumen.dev", "Developer", the chips Billing and Mobile, and 3

#### Scenario: Developer without team warned
- **WHEN** developer Elena is in no team, owns no project and is a member of none
- **THEN** the page shows "Elena Sokolova is not in any team and sees no projects." with "Add to team" opening Elena's user page

### Requirement: Adding a user
"Add user" SHALL take a work email (required, a valid address, not yet a user with access), an optional name, the role and any number of teams, preview the projects the user will see, and on "Send invitation" create the user and send the invitation. A wrong or taken email SHALL be named under the field and nothing is created.

#### Scenario: Invitation sent
- **WHEN** an administrator enters "maria@lumen.dev", name "Maria Kim", role Developer, teams Mobile and Warehouse, and presses "Send invitation"
- **THEN** a confirmation says an invitation was sent to maria@lumen.dev
- **AND** the Users page lists Maria with the teams Mobile and Warehouse

#### Scenario: Preview of visible projects
- **WHEN** the administrator ticks team Mobile on the form
- **THEN** the "Will see projects" panel lists Mobile Bank Lite and Lumen CRM
- **AND** with no team ticked it says "None yet. Without a team a developer sees no projects."

#### Scenario: Invalid email
- **WHEN** the administrator enters "maria@" and presses "Send invitation"
- **THEN** the field shows "Enter a valid email address" and no user is created

#### Scenario: Email already a user
- **WHEN** the administrator enters "anna@lumen.dev", whose access is open
- **THEN** the field shows "This person already has access" and no letter is sent

#### Scenario: Cancel adding a user
- **WHEN** the administrator presses "Cancel" on the form
- **THEN** the Users page opens and no user is created

### Requirement: User page
A user's page SHALL show name, email, date joined, last sign-in, the role switch, the team chips with "Save", the projects the user sees with the teams that give them, the user's client links with "All links", and "Close access to the Hub".

#### Scenario: Teams of a user changed
- **WHEN** an administrator selects the chip "Warehouse" on Anna's page and presses "Save"
- **THEN** Anna's projects list adds Warehouse Pro "via Warehouse"
- **AND** "Save" is disabled while the selection equals the saved teams

#### Scenario: Projects with their teams
- **WHEN** Anna sees Lumen CRM through Billing and Mobile
- **THEN** the row reads "Lumen CRM" with "via Billing and Mobile"

#### Scenario: Back to users
- **WHEN** the administrator presses "Users" above the name
- **THEN** the Users page opens

#### Scenario: All links of a user
- **WHEN** the administrator presses "All links" on Anna's page
- **THEN** the Links page opens listing only Anna's links

### Requirement: Teams page
The Teams page SHALL list every team with its members and its projects, offer "Create team" (a name not used by another team), and name each project open to no team, with "Open access" leading to that project's admin page.

#### Scenario: Team created
- **WHEN** an administrator presses "Create team" and enters "Contractors"
- **THEN** "Contractors" is listed with 0 members and 0 projects

#### Scenario: Duplicate team name
- **WHEN** an administrator creates a team named "Billing", which exists
- **THEN** the form shows "A team with this name exists" and no team is created

#### Scenario: Project without teams noted
- **WHEN** project "Internal portal" is open to no team
- **THEN** the page shows "1 project is not open to any team: Internal portal." with "Open access" opening its admin project page

#### Scenario: Open a team
- **WHEN** the administrator presses the row "Billing"
- **THEN** the page of team Billing opens

### Requirement: Team page
A team's page SHALL show its name, member and project counts, the Members tab (each member with the other teams they are in, "Remove from team", and "Add member" choosing among users not in the team) and the Projects tab (the projects the team sees), and offer "Rename" and "Delete" after a confirmation.

#### Scenario: Member added
- **WHEN** an administrator adds Maria to Billing
- **THEN** Billing lists Maria and Maria sees the projects of Billing

#### Scenario: Member removed
- **WHEN** an administrator presses "Remove from team" for Igor in Billing
- **THEN** Billing no longer lists Igor and Igor no longer sees projects he saw only through Billing

#### Scenario: Team renamed
- **WHEN** an administrator renames Billing to "Payments"
- **THEN** the Teams page and every user chip show "Payments"

#### Scenario: Rename refused
- **WHEN** an administrator renames Billing to an empty name or to "Mobile", which exists
- **THEN** the form shows "Enter a team name" or "A team with this name exists" and the name stays Billing

#### Scenario: Team deleted
- **WHEN** an administrator deletes Contractors and confirms
- **THEN** Contractors is gone, its members no longer see projects they saw only through it, and its projects stay

#### Scenario: Team deletion cancelled
- **WHEN** an administrator presses "Delete" and cancels the confirmation
- **THEN** the team stays unchanged

#### Scenario: Team projects tab
- **WHEN** the administrator opens the Projects tab of Billing
- **THEN** Lumen CRM and Romashka site are listed

#### Scenario: Back to teams
- **WHEN** the administrator presses "Teams" above the team name
- **THEN** the Teams page opens

### Requirement: Admin projects pages
The admin Projects page SHALL list every project with its teams and offer "New project" and "Edit teams". A project's admin page SHALL show its teams with "Edit", everyone who sees it (the owner, the members, team members and administrators, with the reason), the creation date and owner, the last upload, the masked token, the number of active changes, and its client links with "All project links".

#### Scenario: Project teams edited
- **WHEN** an administrator presses "Edit" on Lumen CRM, adds Warehouse and saves
- **THEN** the members of Warehouse see Lumen CRM
- **AND** "Who sees the project" lists them "via Warehouse"

#### Scenario: Who sees the project
- **WHEN** Lumen CRM is open to Billing and Mobile
- **THEN** the list shows the owner as "owner", each member as "member", each administrator as "administrator" and each team member with the teams that give access

#### Scenario: Edit teams from the list
- **WHEN** the administrator presses "Edit teams" on a project row
- **THEN** that project's admin page opens with its teams editor open

#### Scenario: Open a project from the admin list
- **WHEN** the administrator presses a project row
- **THEN** its admin project page opens, and "Projects" above the name leads back to the list

#### Scenario: All project links
- **WHEN** the administrator presses "All project links" on Lumen CRM
- **THEN** the Links page opens listing only the links of Lumen CRM

#### Scenario: New project from administration
- **WHEN** the administrator presses "New project" on the admin Projects page
- **THEN** the new project form opens
