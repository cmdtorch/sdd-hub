# Spec Delta

## Purpose

Who may sign in to the developer and admin pages of the Hub and how: GitHub or an email link, invitations, the first administrator, the two roles, and closing a user's access.

## ADDED Requirements

### Requirement: Sign-in with GitHub
The sign-in page SHALL offer "Sign in with GitHub". After GitHub confirms the account, the Hub SHALL sign in the user whose email equals one of the verified email addresses of that GitHub account; when there is none, the access-denied message is shown.

#### Scenario: Invited user signs in with GitHub
- **WHEN** "anna@lumen.dev" was invited and signs in with a GitHub account whose verified emails include "anna@lumen.dev"
- **THEN** she lands on "My projects" signed in as anna@lumen.dev

#### Scenario: GitHub account without a known email
- **WHEN** someone signs in with a GitHub account none of whose verified emails belongs to a user
- **THEN** the sign-in page shows "You have no access to the Hub. Ask an administrator to invite you." and no session is created

### Requirement: Sign-in by an email link
The sign-in page SHALL take an email address and, for a user of the Hub, send a sign-in link and show the "check your mail" state naming the address. The link SHALL be valid 24 hours and once. For an address that is not a user, no letter is sent and the access-denied message is shown.

#### Scenario: Email link requested
- **WHEN** user "igor@lumen.dev" enters his address and presses "Send sign-in link"
- **THEN** one letter with a sign-in link is sent to igor@lumen.dev
- **AND** the page shows that a link was sent to igor@lumen.dev

#### Scenario: Email link signs in once
- **WHEN** Igor opens the link within 24 hours
- **THEN** he is signed in and lands on "My projects"
- **AND** opening the same link again shows "This sign-in link has expired or was already used" and does not sign in

#### Scenario: Email link expired
- **WHEN** Igor opens a sign-in link 24 hours and 1 minute after it was sent
- **THEN** the sign-in page shows "This sign-in link has expired or was already used" and he is not signed in

#### Scenario: Email link for an unknown address
- **WHEN** "stranger@mail.com", who is not a user, asks for a sign-in link
- **THEN** no letter is sent and the page shows "You have no access to the Hub. Ask an administrator to invite you."

### Requirement: Invitations
An administrator SHALL invite a person by email; the Hub SHALL create the user with the chosen role and teams and send an invitation letter with a sign-in link valid 24 hours and once. After the link expires the invited user signs in with GitHub or a new email link.

#### Scenario: Invitation letter signs in
- **WHEN** an administrator invites "maria@lumen.dev" and Maria opens the invitation link within 24 hours
- **THEN** she is signed in and sees the projects of the teams chosen in the invitation

#### Scenario: Expired invitation
- **WHEN** Maria opens the invitation link 25 hours after it was sent
- **THEN** the page shows "This sign-in link has expired or was already used"
- **AND** she can still sign in by a new email link

### Requirement: Only invited people get in
Only users created by an invitation, and the configured first administrator, SHALL be able to sign in. Nobody else gets a session by any sign-in way.

#### Scenario: Uninvited GitHub user refused
- **WHEN** a person who was never invited signs in with GitHub
- **THEN** the access-denied message is shown and no user is created

### Requirement: First administrator from the configuration
The email address set in the Hub's configuration SHALL be an administrator. It SHALL sign in without an invitation, and it SHALL never lose the administrator role or its access.

#### Scenario: Configured administrator signs in on an empty Hub
- **WHEN** the configuration names "oleg@lumen.dev" and the Hub has no users, and Oleg asks for an email sign-in link
- **THEN** the letter is sent, Oleg signs in and sees the "Administration" section

#### Scenario: Configured administrator cannot be demoted
- **WHEN** anyone tries to set the role of oleg@lumen.dev to Developer or to close his access
- **THEN** the request is refused with `403` and he stays an administrator with access

### Requirement: Roles
A user SHALL be a Developer, who sees the projects of their teams, or an Administrator, who sees every project and the "Administration" section. Only the configured administrator SHALL give or take away the Administrator role; other administrators invite with the Developer role only.

#### Scenario: Configured administrator promotes a developer
- **WHEN** the configured administrator switches Anna's role to Administrator on her user page
- **THEN** Anna sees every project and the "Administration" section on her next page load

#### Scenario: Other administrator cannot change roles
- **WHEN** administrator Pavel, who is not the configured administrator, opens Anna's user page
- **THEN** the role switch is shown read-only
- **AND** a request from Pavel to change a role is refused with `403`

#### Scenario: Other administrator invites only developers
- **WHEN** administrator Pavel opens "Add user"
- **THEN** the role "Administrator" cannot be chosen
- **AND** an invitation request from Pavel with the role Administrator is refused with `403`

#### Scenario: Developer cannot open administration
- **WHEN** developer Igor opens an administration page address
- **THEN** the Hub answers "Page not found" with `404` and shows no admin data

### Requirement: Closing a user's access
An administrator SHALL close a user's access to the Hub after a confirmation. The user's sessions SHALL end at once and the user can no longer sign in; the user's open client links keep working. Only the configured administrator closes the access of an administrator. Inviting the same email again restores access.

#### Scenario: Closed user is signed out
- **WHEN** an administrator closes Elena's access while she is signed in
- **THEN** her next page request shows the sign-in page
- **AND** her sign-in with GitHub or an email link shows the access-denied message

#### Scenario: Closing needs confirmation
- **WHEN** an administrator presses "Close access" and cancels the confirmation
- **THEN** Elena's access stays open

#### Scenario: Links of a closed user keep working
- **WHEN** Elena's access is closed while her client link "Landing texts" is open
- **THEN** the client can still answer and send on "Landing texts"

#### Scenario: Other administrator cannot close an administrator's access
- **WHEN** administrator Pavel, who is not the configured administrator, opens the page of administrator Anna
- **THEN** "Close access" is not offered
- **AND** a request from Pavel to close Anna's access is refused with `403`

#### Scenario: Re-invitation restores access
- **WHEN** an administrator invites elena@lumen.dev again after her access was closed
- **THEN** Elena can sign in with the new invitation link

### Requirement: Developer pages need a session
Every developer and admin page SHALL need a signed-in user; without one the sign-in page is shown. A session SHALL last 30 days.

#### Scenario: Not signed in
- **WHEN** someone without a session opens a project page address
- **THEN** the sign-in page is shown and no project data is sent
