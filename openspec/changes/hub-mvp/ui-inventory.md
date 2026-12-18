# UI Inventory

## Screenshots

| Tag | File | Fingerprint |
|---|---|---|
| U1 | 01-client-link.png | 350f3fb1930b8c714259e9338ccecf6f5df6c3293bb98ae0aa390ad4a2d1fe76 |
| U2 | 02-client-link-sent.png | f74d9051f7986b5033847e88b51b40f9242d5a7c72a166f094c0c5aa9f61e581 |
| U3 | 03-client-question.png | 69c76dd5ebc674922948b0b212d8958370cd00e4119ebda22bbb4afe7269d9bc |
| U4 | 04-client-question-sent.png | c8c1d7908d66612732e2d91a1467daa7f04a7ac56157de1a5ab837eec859f889 |
| U5 | 05-client-attachment.png | fbe46d7f1183191f409c30de22584859e64a7b8d4fee23e20797cee52b7e6bd4 |
| U6 | 06-client-review.png | 44f61beffefb158c44b3e1088b7b80954e253b11a5775bc41ad669dab97a3026 |
| U7 | 07-client-thanks.png | fae2074cc5a8e086759aa2f6b4cca020eecada6fb38de4471cc94c2b336715f7 |
| U8 | 08-client-states.png | ec1bd142d6e47dc333dab472f4ca8a73e090ac2964cdf70bdc184a3f1a414187 |
| U9 | 09-dev-login.png | 6bc79441078fb04aad0842ae7d84ea1e3b535d022ada5957004ef5a2d94a70b4 |
| U10 | 10-dev-projects.png | f26a9b53dedff5654513c3f0d96445012459613e442fe3fcb96119c7af321e97 |
| U11 | 11-dev-new-project.png | bfc082364415040540559087271e3ca2a9e001e2ebd97f973345c84c57bac478 |
| U12 | 12-dev-project.png | 7521040b9aad34967b97ab6937a210c262912194639d939c48df1fb5263ba151 |
| U13 | 13-dev-change.png | 3bebb9149ed415e282889fc765821b24471a1869e309ea6d864e61c0449b8091 |
| U14 | 14-dev-new-link.png | 98cf28ad08601f6195c312b669e0416aaa79dcdb9e8d7498291e549e377b5437 |
| U15 | 15-dev-project-settings.png | 8c105e2eaeeb0d8b82834bafef8b36270d1b942e0e02b52bbadd4b37e06bd02b |
| U16 | 16-dev-states.png | 09e0706d46650f516dbd837c20a86971f3821086ea52a9f4df1933171b74fdfc |
| U17 | 17-admin-users.png | cdfd15891736be5db2efde21edee31adea53c4bd69281fe8c453731a67694185 |
| U18 | 18-admin-user.png | d5ea37bb4b45414bc103ceb8733be0487bf2b7c1e92047eeba4eca722974c905 |
| U19 | 19-admin-add-user.png | 53f041ddb56ee9364f0680da956f318d4815754d8c6471cedbbd53c00ef817ac |
| U20 | 20-admin-teams.png | 67b3e0c0ff4f20f34dc943253c0a33e5e6c2294f42ae0f1f82b2f574a3801e1a |
| U21 | 21-admin-team.png | e6b574441874878f7ff63e5b194a5f24277295343dfab26b9ee917db3d371e70 |
| U22 | 22-admin-projects.png | 7fbd4f317ed0695194c7ac8c15cc415cf04b93597ae30e8bea13abf717e64a2f |
| U23 | 23-admin-project.png | 8768391d7414626aa90037d825c885c1bd0340685da0c214b1cd2a0417cabb38 |
| U24 | 24-admin-links.png | 15c28c82f810b971e9163a83ba3ccddc793a608100d317aaa343b471eaf0a354 |
| U25 | 25-admin-audit.png | 8cb6f32010a0d2d4b772aef3eda4a3d8ab9e0e211be263247720b42d3fb92c9d |

## Screen: client-link-page

Screenshots: U1 (draft), U2 (sent), U8 (states)

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| continue-button | button | draft | in scope | [desc] | client-answering :: Continue from the first unanswered question |
| answer-remaining-button | button | sent | in scope | [desc] | client-answering :: Link page after sending |
| material-item | link | draft, sent | in scope | [desc] | client-answering :: PDF opened |
| question-list-item | link | draft, sent | in scope | [desc] | client-answering :: Question list opens a question |
| loading-state | state | states | in scope | [Q17] | client-answering :: Loading |
| load-error-state | state | states | in scope | [Q17] | client-answering :: Load error and retry |
| retry-button | button | states | in scope | [Q17] | client-answering :: Load error and retry |
| link-closed-state | state | states | in scope | [Q17] | client-answering :: Closed by a developer; client-answering :: Closed for the coding stage |
| view-answers-button | button | states | in scope | [Q17] | client-answering :: View answers read-only |
| all-answered-state | state | states | out of scope | [Q17] | — |
| change-answer-button | button | states | out of scope | [Q17] | — |
| link-not-found-state | state | states | out of scope | [Q17] | — |
| client-language-switcher | menu | draft, sent | in scope | [Q20] | localization :: Client switches language |

## Screen: client-question-card

Screenshots: U3 (draft), U4 (sent)

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| all-questions-link | link | draft, sent | in scope | [desc] | client-answering :: Back and all questions |
| back-button | button | draft, sent | in scope | [desc] | client-answering :: Back and all questions |
| skip-button | button | draft | in scope | [desc] | client-answering :: Skip an unanswered question |
| next-button | button | sent | in scope | [desc] | client-answering :: Last question leads to review |
| answer-option | field | draft, sent | in scope | [desc] | client-answering :: Multiple choice card; client-answering :: Single choice card |
| other-text-field | field | draft | in scope | [desc] | client-answering :: Other with text; client-answering :: Other without text |
| add-note-link | link | sent | in scope | [desc] | client-answering :: Note added |
| confirm-team-answer | button | sent | in scope | [desc] | client-answering :: Confirming the team answer |

## Screen: client-attachment-viewer

Screenshots: U5

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| close-viewer-button | button | — | in scope | [desc] | client-answering :: Viewer closed |
| download-file-button | button | — | in scope | [Q14] | client-answering :: File downloaded |
| page-prev-button | button | — | out of scope | [Q14] | — |
| page-next-button | button | — | out of scope | [Q14] | — |
| zoom-out-button | button | — | out of scope | [Q14] | — |
| zoom-in-button | button | — | out of scope | [Q14] | — |
| next-file-link | link | — | out of scope | [Q14] | — |

## Screen: client-review-send

Screenshots: U6

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| back-to-questions-link | link | — | in scope | [desc] | client-answering :: Back to questions |
| answer-summary-item | link | — | in scope | [desc] | client-answering :: Review item opens its question |
| send-answers-button | button | — | in scope | [desc] | client-answering :: Partial send |
| partial-send-warning | state | — | in scope | [Q10] | client-answering :: Partial send warning |

## Screen: client-thanks

Screenshots: U7

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| thanks-state | state | — | out of scope | [Q17] | — |
| thanks-remaining-button | button | — | out of scope | [Q17] | — |
| thanks-list-button | button | — | out of scope | [Q17] | — |

## Screen: dev-login

Screenshots: U9

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| github-login-button | button | — | in scope | [Q1] | developer-access :: Invited user signs in with GitHub |
| login-email-field | field | — | in scope | [Q1] | developer-access :: Email link requested |
| email-link-button | button | — | in scope | [Q1] | developer-access :: Email link requested |
| email-sent-state | state | — | in scope | [Q1] | developer-access :: Email link requested |
| access-denied-state | state | — | in scope | [Q23] | developer-access :: Email link for an unknown address; developer-access :: GitHub account without a known email |
| link-expired-state | state | — | in scope | [Q31] | developer-access :: Email link expired |

## Screen: dev-projects

Screenshots: U10

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| project-search-field | field | — | in scope | [Q6] | projects :: Search narrows the list |
| new-project-button | button | — | in scope | [desc] | projects :: Project created by a developer |
| project-row-link | link | — | in scope | [desc] | projects :: Open a project |
| user-avatar-menu | menu | — | out of scope | [Q6] | — |
| dev-language-switcher | menu | — | in scope | [Q20] | localization :: Developer switches language |

## Screen: dev-new-project

Screenshots: U11

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| project-name-input | field | — | in scope | [desc] | projects :: Empty name refused |
| project-repo-input | field | — | out of scope | [Q6] | — |
| create-project-submit | button | — | in scope | [desc] | projects :: Project created by a developer |
| cancel-project-link | link | — | in scope | [desc] | projects :: Cancel creating a project |
| token-reveal-state | state | — | in scope | [Q4] | projects :: Token revealed after creation |

## Screen: dev-project

Screenshots: U12

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| breadcrumb-links | link | — | in scope | [desc] | projects :: Breadcrumb to projects |
| changes-tab | link | — | in scope | [desc] | change-tracking :: Active tab |
| settings-tab | link | — | in scope | [desc] | projects :: Settings tab |
| change-filter-tabs | toggle | — | in scope | [Q7] | change-tracking :: Active tab; change-tracking :: Archived tab |
| change-row-link | link | — | in scope | [desc] | change-tracking :: Change row opens the change |

## Screen: dev-change

Screenshots: U13

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| create-link-button | button | — | in scope | [desc] | change-tracking :: Create link from the change page |
| add-link-button | button | — | in scope | [desc] | change-tracking :: Create link from the change page |
| question-filter-tabs | toggle | — | in scope | [Q7] | change-tracking :: Unanswered filter; change-tracking :: Answered filter |
| copy-link-button | button | — | in scope | [desc] | change-tracking :: Copy link address |
| open-as-client-link | link | — | in scope | [Q7] | change-tracking :: Open as client |
| close-link-button | button | — | in scope | [desc] | client-links :: Colleague closes a link |
| change-file-item | link | — | in scope | [Q7] | change-tracking :: File opened |

## Screen: dev-new-link

Screenshots: U14

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| link-name-field | field | — | in scope | [desc][D1] | client-links :: Name required |
| question-checkbox | toggle | — | in scope | [desc] | client-links :: Link created |
| unavailable-question-state | state | — | in scope | [desc][D1] | client-links :: Locked question shown |
| select-all-button | button | — | out of scope | [Q7] | — |
| clear-selection-button | button | — | out of scope | [Q7] | — |
| attachment-checkbox | toggle | — | in scope | [desc] | client-links :: Only sources files offered |
| create-link-submit | button | — | in scope | [desc] | client-links :: Link created |
| cancel-link-action | link | — | in scope | [desc] | client-links :: Cancel creating a link |

## Screen: dev-project-settings

Screenshots: U15

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| reissue-token-button | button | — | in scope | [Q5] | projects :: Token reissued |
| settings-name-field | field | — | out of scope | [Q6] | — |
| settings-repo-field | field | — | out of scope | [Q6] | — |
| save-project-button | button | — | out of scope | [Q6] | — |
| archive-project-button | button | — | in scope | [Q6] | projects :: Project archived |
| project-members-list | field | — | in scope | [Q41][Q43][Q45] | projects :: Owner adds a member; projects :: Owner removes a member; projects :: Member cannot change the members |

## Screen: dev-states

Screenshots: U16

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| projects-empty-state | state | — | in scope | [Q18] | projects :: Empty project list |
| empty-create-button | button | — | in scope | [Q18] | projects :: Empty project list |
| project-loading-state | state | — | in scope | [Q18] | change-tracking :: Loading placeholder |
| stale-upload-state | state | — | in scope | [Q18] | change-tracking :: Stale upload warning |
| no-questions-state | state | — | in scope | [Q18] | change-tracking :: No questions yet |
| all-answered-state | state | — | in scope | [Q18] | change-tracking :: All questions answered |
| all-answered-close-button | button | — | in scope | [Q18] | change-tracking :: All questions answered |
| no-changes-state | state | — | out of scope | [Q18] | — |
| open-settings-button | button | — | out of scope | [Q18] | — |
| page-error-state | state | — | out of scope | [Q18] | — |

## Screen: admin-users

Screenshots: U17

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| admin-nav-menu | menu | — | in scope | [Q2] | teams :: Admin navigation |
| my-projects-link | link | — | in scope | [Q2] | teams :: Admin navigation |
| add-user-button | button | — | in scope | [Q2] | teams :: Invitation sent |
| user-row-link | link | — | in scope | [Q2] | teams :: Users listed |
| no-team-warning | state | — | in scope | [Q2] | teams :: Developer without team warned |
| add-to-team-link | link | — | in scope | [Q2] | teams :: Developer without team warned |

## Screen: admin-user-detail

Screenshots: U18

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| back-users-link | link | — | in scope | [Q2] | teams :: Back to users |
| user-role-toggle | toggle | — | in scope | [Q27] | developer-access :: Configured administrator promotes a developer; developer-access :: Other administrator cannot change roles |
| user-team-chips | toggle | — | in scope | [Q2] | teams :: Teams of a user changed |
| save-teams-button | button | — | in scope | [Q2] | teams :: Teams of a user changed |
| user-links-link | link | — | in scope | [Q28] | teams :: All links of a user |
| close-access-button | button | — | in scope | [Q28] | developer-access :: Closed user is signed out; developer-access :: Closing needs confirmation |

## Screen: admin-add-user

Screenshots: U19

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| invite-email-field | field | — | in scope | [Q2] | teams :: Invitation sent |
| invite-name-field | field | — | in scope | [Q2] | teams :: Invitation sent |
| invite-role-radio | toggle | — | in scope | [Q27] | developer-access :: Other administrator invites only developers |
| invite-team-chips | toggle | — | in scope | [Q2] | teams :: Preview of visible projects |
| send-invite-button | button | — | in scope | [Q2] | teams :: Invitation sent |
| cancel-invite-link | link | — | in scope | [Q2] | teams :: Cancel adding a user |
| invite-sent-state | state | — | in scope | [Q2] | teams :: Invitation sent |
| invite-email-error | state | — | in scope | [Q2] | teams :: Invalid email; teams :: Email already a user |

## Screen: admin-teams

Screenshots: U20

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| create-team-button | button | — | in scope | [Q2] | teams :: Team created |
| team-row-link | link | — | in scope | [Q2] | teams :: Open a team |
| admin-only-notice | state | — | in scope | [Q2] | teams :: Project without teams noted |
| open-access-link | link | — | in scope | [Q2] | teams :: Project without teams noted |

## Screen: admin-team-detail

Screenshots: U21

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| back-teams-link | link | — | in scope | [Q2] | teams :: Back to teams |
| rename-team-button | button | — | in scope | [Q28] | teams :: Team renamed |
| delete-team-button | button | — | in scope | [Q28] | teams :: Team deleted; teams :: Team deletion cancelled |
| team-members-tab | link | — | in scope | [Q2] | teams :: Member added |
| team-projects-tab | link | — | in scope | [Q2] | teams :: Team projects tab |
| add-member-button | button | — | in scope | [Q2] | teams :: Member added |
| remove-member-button | button | — | in scope | [Q2] | teams :: Member removed |

## Screen: admin-projects

Screenshots: U22

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| admin-new-project-button | button | — | in scope | [desc][Q2] | teams :: New project from administration |
| admin-project-row-link | link | — | in scope | [Q2] | teams :: Open a project from the admin list |
| edit-teams-link | link | — | in scope | [Q2] | teams :: Edit teams from the list |

## Screen: admin-project-detail

Screenshots: U23

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| back-projects-link | link | — | in scope | [Q2] | teams :: Open a project from the admin list |
| edit-project-teams-button | button | — | in scope | [Q2] | teams :: Project teams edited |
| project-links-link | link | — | in scope | [Q28] | teams :: All project links |

## Screen: admin-links

Screenshots: U24

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| links-team-filter | toggle | — | in scope | [Q28] | client-links :: Team filter |
| open-only-checkbox | toggle | — | in scope | [Q28] | client-links :: Only open filter |

## Screen: admin-audit

Screenshots: U25

| Element | Type | Variants | Decision | Source | Scenarios |
|---|---|---|---|---|---|
| audit-team-filter | toggle | — | in scope | [Q28] | audit-log :: Team filter on audit |
