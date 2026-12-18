# Verification Plan

## Scenario coverage

| Capability | Requirement | Scenario | Level | Critical | Test data / setup | Manual reason |
|---|---|---|---|---|---|---|
| kit-api | Token authentication | Valid token selects its project | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Token authentication | Missing token | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Token authentication | Unknown token | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Token authentication | Revoked token after reissue | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | API version check | Supported version | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | API version check | Old version refused | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | API version check | Missing version header refused | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Upload of a change | First upload creates the change | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Upload of a change | File list is replaced | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Upload of a change | Questions are replaced | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Upload of a change | Files already held are not requested | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Upload of a change | Files of another project are requested | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Upload of a change | Two branches update one change | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Upload of a change | Malformed upload body | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Blob upload | Blob stored | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Blob upload | Blob too large | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Blob upload | File of exactly 50 MB accepted | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Blob upload | Hash mismatch | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Blob upload | Unlisted blob refused | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | State of a change | Change with one link | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | State of a change | Unknown change | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | State of a change | Draft answers are not counted | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Pending answers | Pending answers of the project | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Pending answers | No pending answers | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Pending answers of one change | Answer with Other and a note | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Pending answers of one change | Asked keeps the wording the client saw | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Pending answers of one change | Unknown change for answers | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | A new answer id on every client edit | Edited answer gets a new id | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Marking answers as pulled | Pulled answer leaves the pending lists | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Marking answers as pulled | Pulled answer of a removed question | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Marking answers as pulled | Stale answer id ignored | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Synced value of a question | Synced set when the question goes on a link | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Synced value of a question | Blank repository answer | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Archiving a change | Archive closes links | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Archiving a change | Archive twice | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Archiving a change | Archive of an unknown change | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| kit-api | Round trip with sdd-kit | Client answer reaches the repository | integration | yes | project "Lumen CRM" with a token; change "add-export" with 3 questions; a second project | — |
| developer-access | Sign-in with GitHub | Invited user signs in with GitHub | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Sign-in with GitHub | GitHub account without a known email | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Sign-in by an email link | Email link requested | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Sign-in by an email link | Email link signs in once | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Sign-in by an email link | Email link expired | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Sign-in by an email link | Email link for an unknown address | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Invitations | Invitation letter signs in | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Invitations | Expired invitation | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Only invited people get in | Uninvited GitHub user refused | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | First administrator from the configuration | Configured administrator signs in on an empty Hub | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | First administrator from the configuration | Configured administrator cannot be demoted | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Roles | Configured administrator promotes a developer | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Roles | Other administrator cannot change roles | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Roles | Other administrator invites only developers | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Roles | Developer cannot open administration | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Closing a user's access | Closed user is signed out | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Closing a user's access | Closing needs confirmation | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Closing a user's access | Links of a closed user keep working | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Closing a user's access | Other administrator cannot close an administrator's access | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Closing a user's access | Re-invitation restores access | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| developer-access | Developer pages need a session | Not signed in | integration | yes | ADMIN_EMAIL=oleg@lumen.dev; users anna (developer), pavel (admin); Mailpit sink; GitHub OAuth stubbed at the provider boundary | — |
| teams | Project visibility through teams | Developer sees the union of team projects | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Project visibility through teams | Developer without a team sees no project | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Project visibility through teams | Owned and member projects seen without a team | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Project visibility through teams | Hidden project answers not found | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Project visibility through teams | Administrator sees every project | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Administration navigation | Admin navigation | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Users page | Users listed | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Users page | Developer without team warned | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Adding a user | Invitation sent | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Adding a user | Preview of visible projects | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Adding a user | Invalid email | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Adding a user | Email already a user | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Adding a user | Cancel adding a user | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | User page | Teams of a user changed | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | User page | Projects with their teams | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | User page | Back to users | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | User page | All links of a user | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Teams page | Team created | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Teams page | Duplicate team name | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Teams page | Project without teams noted | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Teams page | Open a team | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Member added | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Member removed | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Team renamed | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Rename refused | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Team deleted | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Team deletion cancelled | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Team projects tab | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Team page | Back to teams | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Admin projects pages | Project teams edited | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Admin projects pages | Who sees the project | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Admin projects pages | Edit teams from the list | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Admin projects pages | Open a project from the admin list | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Admin projects pages | All project links | integration | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| teams | Admin projects pages | New project from administration | unit | no | teams Billing, Mobile, Warehouse; users anna, igor, elena, maria; projects Lumen CRM, Mobile Bank Lite, Romashka site, Internal portal | — |
| projects | Project list | Search narrows the list | unit | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project list | Search without match | unit | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project list | Empty project list | unit | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project list | Open a project | unit | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Creating a project | Project created by a developer | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Creating a project | Empty name refused | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Creating a project | Cancel creating a project | unit | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project members | Owner adds a member | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project members | Owner removes a member | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project members | Only existing users can be added | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project members | Member cannot change the members | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Token shown once | Token revealed after creation | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Token shown once | Token masked afterwards | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Token shown once | Revealed token works for the kit | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Reissuing the token | Token reissued | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Reissuing the token | Reissue cancelled | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Archiving a project | Project archived | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Archiving a project | No new links in an archived project | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Archiving a project | Archive cancelled | integration | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project page tabs | Settings tab | unit | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| projects | Project page tabs | Breadcrumb to projects | unit | no | user anna in Billing and Mobile; projects Lumen CRM, Mobile Bank Lite, Warehouse Pro | — |
| change-tracking | Uploads to archived changes and projects | Upload to an archived change | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Uploads to archived changes and projects | First upload into an archived project | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | List of changes | Active tab | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | List of changes | Archived tab | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | List of changes | Change row opens the change | unit | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | List of changes | Loading placeholder | unit | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Change page summary | Summary counts | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Question cards | Client answer shown | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Question cards | Client note shown | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Question cards | Statuses of questions | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Question cards | Drafts stay hidden | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Question filter | Unanswered filter | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Question filter | Answered filter | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Files of a change | File opened | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Files of a change | File shown on a link | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Files of a change | File not uploaded yet | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Links panel of a change | Copy link address | unit | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Links panel of a change | Open as client | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Links panel of a change | Create link from the change page | unit | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Change states | Stale upload warning | unit | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Change states | No warning for a recent upload | unit | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Change states | No questions yet | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Change states | All questions answered | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Coding stage | Tasks file closes the open links | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Coding stage | Later link stays open | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Coding stage | Answer sent before coding stays locked | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| change-tracking | Coding stage | Nested tasks file does not count | integration | no | project Lumen CRM with change add-invoice-export: 11 questions, one open link, files in sources/ | — |
| client-links | Creating a link | Link created | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Creating a link | Name required | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Creating a link | Question required | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Creating a link | Only sources files offered | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Creating a link | Summary of what the client sees | unit | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Creating a link | Cancel creating a link | unit | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Creating a link | No link on an archived change | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | One open link per question | Locked question shown | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | One open link per question | Conflicting request refused | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | One open link per question | Question free again after close | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | One open link per question | Team answer hint | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Closing a link | Colleague closes a link | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Closing a link | Close cancelled | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Automatic closing | Link expires | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Automatic closing | Link still open before 7 days | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Author losing access | Author removed from the team | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Admin links page | Team filter | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Admin links page | Only open filter | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Admin links page | Links of one author | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-links | Admin links page | Author without access marked | integration | yes | change with 11 questions, open link "Invoice export: details" holding Q1-Q7, two sources/ files; clock control for expiry | — |
| client-answering | Link page | Link page before sending | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Link page | Continue from the first unanswered question | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Link page | Link page after sending | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Link page | Question list opens a question | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Question card | Multiple choice card | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Question card | Single choice card | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Question card | Skip an unanswered question | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Question card | Back and all questions | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Question card | Last question leads to review | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Kinds of answers | Other with text | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Kinds of answers | Other without text | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Kinds of answers | Note added | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Team answer to confirm | Team answer preselected | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Team answer to confirm | Confirming the team answer | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Team answer to confirm | Unconfirmed team answer does not count | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Team answer to confirm | Team answer with Other text | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Team answer to confirm | Team answer without letters | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Team answer to confirm | Recommendation hidden | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Draft on the Hub | Draft on another device | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Draft on the Hub | Draft invisible to the team | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Review and send | Partial send | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Review and send | Send disabled without answers | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Review and send | Partial send warning | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Review and send | Review item opens its question | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Review and send | Back to questions | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Changes after the first send | Edited answer reaches the team | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Changes after the first send | Sent answer cannot be emptied | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Changes after the first send | Remaining question answered later | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Latest wording | Wording updated | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Latest wording | Question removed | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Latest wording | Question switches to single choice | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Latest wording | Sent answer of a removed question stays for the kit | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Latest wording | Removed option leaves the draft | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Latest wording | Sent answer kept when its option is removed | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Materials and viewer | PDF opened | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Materials and viewer | Markdown rendered | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Materials and viewer | File downloaded | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Materials and viewer | Viewer closed | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Materials and viewer | Unchosen file refused | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Client states | Loading | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Client states | Load error and retry | unit | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Closed by a developer | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Closed for the coding stage | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Closed after expiry | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Closed after the change was archived | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Closed after the project was archived | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Link closes while the client answers | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Unknown link address | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | View answers read-only | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Unsent drafts stay unsent | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| client-answering | Answers closed | Sending to a closed link refused | integration | yes | link with 7 questions (single, multiple, Other, team answer "C"), PDF, PNG and markdown attachments | — |
| audit-log | Recorded events | Member added recorded | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| audit-log | Recorded events | Client send recorded | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| audit-log | Recorded events | Event texts | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| audit-log | Recorded events | Automatic close recorded | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| audit-log | Recorded events | Token reissue recorded | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| audit-log | Recorded events | Project without teams recorded | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| audit-log | Audit page | Team filter on audit | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| audit-log | Audit page | Newest first | integration | no | admin oleg, teams Billing, Mobile, Warehouse; one project and one link | — |
| localization | Three interface languages | Client page in Azerbaijani | integration | no | link and developer pages; browsers with Accept-Language ru-RU, de-DE | — |
| localization | Three interface languages | Dates follow the language | unit | no | link and developer pages; browsers with Accept-Language ru-RU, de-DE | — |
| localization | Default language from the browser | Russian browser | unit | no | link and developer pages; browsers with Accept-Language ru-RU, de-DE | — |
| localization | Default language from the browser | Unsupported browser language | unit | no | link and developer pages; browsers with Accept-Language ru-RU, de-DE | — |
| localization | Language switch | Client switches language | integration | no | link and developer pages; browsers with Accept-Language ru-RU, de-DE | — |
| localization | Language switch | Developer switches language | unit | no | link and developer pages; browsers with Accept-Language ru-RU, de-DE | — |
| localization | Email language | Invitation language | integration | no | link and developer pages; browsers with Accept-Language ru-RU, de-DE | — |
| projects | Archiving a project | Project archived | manual | yes | a project with 2 open links in a staging Hub | dangerous: closes every open link of the project at once, irreversibly |
| teams | Team page | Team deleted | manual | yes | a team with 3 members and 2 projects in a staging Hub | dangerous: removes project access of many users at once, irreversibly |
| projects | Reissuing the token | Token reissued | manual | yes | a project whose kit is configured on two developer machines | dangerous: irreversibly breaks the kit of every developer of the project until they set the new token |
| localization | Three interface languages | Client page in Azerbaijani | manual | no | the client link page and the developer pages in az | cannot be automated: a speaker of Azerbaijani judges whether the translations read naturally |

## Exclusions

| Capability | Scenario | Reason |
|---|---|---|
| — | — | None. |

## Requirement trace

| Capability | Requirement | Sources |
|---|---|---|
| kit-api | Token authentication | [desc][D1] |
| kit-api | API version check | [desc][D1] |
| kit-api | Upload of a change | [desc][D1] |
| kit-api | Blob upload | [D1][Q15] |
| kit-api | State of a change | [desc][D1] |
| kit-api | Pending answers | [desc][D1] |
| kit-api | Pending answers of one change | [desc][D1] |
| kit-api | A new answer id on every client edit | [desc][D1] |
| kit-api | Marking answers as pulled | [desc][D1] |
| kit-api | Synced value of a question | [desc][D1] |
| kit-api | Archiving a change | [D1][Q16] |
| kit-api | Round trip with sdd-kit | [desc] |
| developer-access | Sign-in with GitHub | [Q1][Q2][Q22][Q23][Q27][Q28][Q31][Q42] |
| developer-access | Sign-in by an email link | [Q1][Q2][Q22][Q23][Q27][Q28][Q31][Q42] |
| developer-access | Invitations | [Q2][Q31] |
| developer-access | Only invited people get in | [Q23] |
| developer-access | First administrator from the configuration | [Q22] |
| developer-access | Roles | [Q2][Q27] |
| developer-access | Closing a user's access | [Q28][Q29][Q42] |
| developer-access | Developer pages need a session | [Q1][Q2][Q22][Q23][Q27][Q28][Q31][Q42] |
| teams | Project visibility through teams | [Q2][Q27][Q28][Q41] |
| teams | Administration navigation | [Q2][Q27][Q28][Q41] |
| teams | Users page | [Q2][Q27][Q28][Q41] |
| teams | Adding a user | [Q2][Q27][Q28][Q41] |
| teams | User page | [Q2][Q27][Q28][Q41] |
| teams | Teams page | [Q2][Q27][Q28][Q41] |
| teams | Team page | [Q2][Q27][Q28][Q41] |
| teams | Admin projects pages | [Q2][Q27][Q28][Q41] |
| projects | Project list | [desc][Q4][Q5][Q6][Q24][Q39][Q41][Q43][Q44][Q45] |
| projects | Creating a project | [Q24][Q41][Q44] |
| projects | Project members | [Q41][Q43][Q45] |
| projects | Token shown once | [desc][Q4][Q5][Q6][Q24][Q39][Q41][Q43][Q44][Q45] |
| projects | Reissuing the token | [Q5][Q39] |
| projects | Archiving a project | [Q6][Q39] |
| projects | Project page tabs | [desc][Q4][Q5][Q6][Q24][Q39][Q41][Q43][Q44][Q45] |
| change-tracking | Uploads to archived changes and projects | [D1][Q6][Q16] |
| change-tracking | List of changes | [desc][Q7][Q18][Q25][Q26] |
| change-tracking | Change page summary | [desc][Q7][Q18][Q25][Q26] |
| change-tracking | Question cards | [desc][Q7][Q18][Q25][Q26] |
| change-tracking | Question filter | [desc][Q7][Q18][Q25][Q26] |
| change-tracking | Files of a change | [desc][Q7][Q18][Q25][Q26] |
| change-tracking | Links panel of a change | [desc][Q7][Q18][Q25][Q26] |
| change-tracking | Change states | [desc][Q7][Q18][Q25][Q26] |
| change-tracking | Coding stage | [Q21][Q25][Q26] |
| client-links | Creating a link | [desc][D1][Q8][Q16][Q26][Q28][Q29][Q30] |
| client-links | One open link per question | [D1] |
| client-links | Closing a link | [Q30] |
| client-links | Automatic closing | [Q8][Q16][Q26][Q6] |
| client-links | Author losing access | [Q29] |
| client-links | Admin links page | [Q28] |
| client-answering | Link page | [desc][Q9][Q10][Q11][Q12][Q13][Q14][Q17][Q21][Q40] |
| client-answering | Question card | [desc][Q9][Q10][Q11][Q12][Q13][Q14][Q17][Q21][Q40] |
| client-answering | Kinds of answers | [desc][Q9][Q10][Q11][Q12][Q13][Q14][Q17][Q21][Q40] |
| client-answering | Team answer to confirm | [desc][Q11] |
| client-answering | Draft on the Hub | [Q9] |
| client-answering | Review and send | [desc][Q10] |
| client-answering | Changes after the first send | [desc][Q9][Q10][Q11][Q12][Q13][Q14][Q17][Q21][Q40] |
| client-answering | Latest wording | [Q12] |
| client-answering | Materials and viewer | [desc][Q13][Q14] |
| client-answering | Client states | [Q17] |
| client-answering | Answers closed | [Q17][Q21][Q40] |
| audit-log | Recorded events | [Q28][Q38] |
| audit-log | Audit page | [Q28][Q38] |
| localization | Three interface languages | [Q3][Q20] |
| localization | Default language from the browser | [Q3][Q20] |
| localization | Language switch | [Q3][Q20] |
| localization | Email language | [Q20] |

## Environment

- Backend tests (pytest): PostgreSQL 16 from `docker compose` with a separate test database migrated once per session and truncated per test; Mailpit as the SMTP sink; a temporary `BLOB_DIR`; a controllable clock for link expiry and the stale-upload warning.
- Frontend tests (Vitest + Testing Library): components with a mocked website API; `unit` rows of the table.
- Contract test (`Round trip with sdd-kit`): the full stack up with `docker compose`, Node 20 and network access to install sdd-kit 0.10.0.
- E2E (Playwright) against the real backend on an empty test database, per the Main round answer; the E2E scenarios are chosen at the E2E stage.
- Assumed without a question: the three kit-api, client-answering and client-links capabilities plus developer-access are critical; GitHub OAuth is stubbed at the provider boundary in tests (no real GitHub account); email is captured by Mailpit; the dangerous manual checks run on a staging Hub; time-dependent scenarios use a controllable clock instead of waiting.
- Running application: yes
