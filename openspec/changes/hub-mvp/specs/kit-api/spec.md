# Spec Delta

## Purpose

The HTTP API under `/api/v1/` that sdd-kit calls to upload a change and its files, read the state of the change and pull the client answers, exactly as the Hub API contract version 1 fixes it.

## ADDED Requirements

### Requirement: Token authentication
Every request under `/api/v1/` SHALL carry `Authorization: Bearer <token>`. The Hub SHALL derive the project from the token. A missing, unknown or revoked token SHALL be answered with `401` and no data. A token never appears in a response body, a page or a log line.

#### Scenario: Valid token selects its project
- **WHEN** the kit sends `GET /api/v1/answers/pending` with the token of project "Lumen CRM"
- **THEN** the response is `200` and lists only changes of "Lumen CRM"

#### Scenario: Missing token
- **WHEN** a request to `GET /api/v1/answers/pending` has no `Authorization` header
- **THEN** the response is `401`

#### Scenario: Unknown token
- **WHEN** a request carries a token that no project has
- **THEN** the response is `401`

#### Scenario: Revoked token after reissue
- **WHEN** the token of a project was reissued and the kit sends a request with the old token
- **THEN** the response is `401`
- **AND** the same request with the new token is answered `200`

### Requirement: API version check
The Hub SHALL read `X-SDD-Hub-API` on every request under `/api/v1/` before the token. It SHALL serve version 1. A missing value, a value that is not a whole number, or a value below 1 SHALL be answered with `426` and the body `{"minApiVersion": 1}`. A value of 1 or higher SHALL be served by the version 1 API.

#### Scenario: Supported version
- **WHEN** a request carries `X-SDD-Hub-API: 1` and a valid token
- **THEN** the request is served normally

#### Scenario: Old version refused
- **WHEN** a request carries `X-SDD-Hub-API: 0`
- **THEN** the response is `426` with the body `{"minApiVersion": 1}`

#### Scenario: Missing version header refused
- **WHEN** a request carries no `X-SDD-Hub-API` header
- **THEN** the response is `426` with the body `{"minApiVersion": 1}`

### Requirement: Upload of a change
`POST /api/v1/changes/{change}/upload` SHALL create the change on its first upload and on every upload replace its file list and its questions with those of the body, store the branch, schema and kit version, record the upload time, and answer `200` with `{url, missing}`. `url` is the change page address; `missing` lists the SHA-256 of listed files whose contents the project does not hold yet.

#### Scenario: First upload creates the change
- **WHEN** the kit uploads change "add-export" for the first time with 2 files and 3 questions
- **THEN** the response is `200` with the change page `url` and `missing` holding both SHA-256 values
- **AND** the project page lists "add-export" with its branch and 3 questions

#### Scenario: File list is replaced
- **WHEN** a change listed `proposal.md` and `sources/a.pdf` and the next upload lists only `proposal.md`
- **THEN** the change page lists only `proposal.md`

#### Scenario: Questions are replaced
- **WHEN** the next upload of a change changes the text of question 3 and leaves out question 5
- **THEN** the change page shows the new text of question 3 and no question 5

#### Scenario: Files already held are not requested
- **WHEN** a change of the project already listed a file with SHA-256 `1ab0…` and its contents were stored, and another change of the same project uploads a file with the same SHA-256
- **THEN** `missing` does not contain `1ab0…`

#### Scenario: Files of another project are requested
- **WHEN** only another project holds the contents of SHA-256 `1ab0…` and this project uploads a file with it
- **THEN** `missing` contains `1ab0…`

#### Scenario: Two branches update one change
- **WHEN** change "add-export" is uploaded from branch "a" and then from branch "b"
- **THEN** the Hub holds one change "add-export" showing branch "b" and the files of the later upload

#### Scenario: Malformed upload body
- **WHEN** the upload body is not valid JSON or lacks `files` or `questions`
- **THEN** the response is `400` and the change is unchanged

### Requirement: Blob upload
`PUT /api/v1/blobs/{sha256}` SHALL store the raw bytes when they hash to `{sha256}`, the size is at most 50 MB (52 428 800 bytes) and a change of the project lists that SHA-256, and answer `204`. A larger body SHALL be answered with `413`, bytes that do not match with `400`, and a SHA-256 that no change of the project lists with `400`; nothing is stored in these cases.

#### Scenario: Blob stored
- **WHEN** the kit sends the bytes of a listed 4 210-byte file whose SHA-256 matches
- **THEN** the response is `204`
- **AND** the next upload of the change does not list that SHA-256 in `missing`

#### Scenario: Blob too large
- **WHEN** the kit sends a listed file of 52 428 801 bytes
- **THEN** the response is `413` and the file stays in `missing` on the next upload

#### Scenario: File of exactly 50 MB accepted
- **WHEN** the kit sends a listed file of 52 428 800 bytes whose SHA-256 matches
- **THEN** the response is `204`

#### Scenario: Hash mismatch
- **WHEN** the bytes sent do not hash to the SHA-256 in the path
- **THEN** the response is `400` and nothing is stored

#### Scenario: Unlisted blob refused
- **WHEN** the kit sends bytes for a SHA-256 that no change of the project lists
- **THEN** the response is `400` and nothing is stored

### Requirement: State of a change
`GET /api/v1/changes/{change}` SHALL answer `200` with `url`, `archived` and `links`: every link created for the change with its label, whether it is open, its question numbers and the numbers the client has sent an answer to. A change never uploaded SHALL be answered with `404`.

#### Scenario: Change with one link
- **WHEN** change "add-export" has an open link "Export formats" with questions 3, 4, 5 and the client has sent an answer to 3
- **THEN** the response lists `{"label": "Export formats", "open": true, "questions": [3, 4, 5], "answered": [3]}` and `archived` is `false`

#### Scenario: Unknown change
- **WHEN** the kit asks for a change that was never uploaded
- **THEN** the response is `404`

#### Scenario: Draft answers are not counted
- **WHEN** the client has a draft answer to question 4 that was never sent
- **THEN** `answered` does not contain 4

### Requirement: Pending answers
A sent client answer SHALL be pending until the kit marks its current `answerId` as pulled. `GET /api/v1/answers/pending` SHALL list each change of the project with pending answers and their question numbers and `answerId`s; with none, `changes` is `[]`. Unsent drafts are never listed.

#### Scenario: Pending answers of the project
- **WHEN** the client sent an answer to question 3 of "add-export" and nothing was pulled
- **THEN** the response is `{"changes": [{"change": "add-export", "questions": [{"number": 3, "answerId": "<id>"}]}]}`

#### Scenario: No pending answers
- **WHEN** every sent answer of the project has been pulled
- **THEN** the response is `{"changes": []}`

### Requirement: Pending answers of one change
`GET /api/v1/changes/{change}/answers?pending=1` SHALL answer each pending answer with `question`, `answerId`, `choice` (`letters`, `other` or `null`, `note` or `null`), `asked` (the question text and options as the client saw them when answering) and `synced`. A change never uploaded SHALL be answered with `404`.

#### Scenario: Answer with Other and a note
- **WHEN** the client sent letters A and X with Other "PDF" and note "PDF for the accountant" to question 3
- **THEN** the answer holds `"choice": {"letters": ["A", "X"], "other": "PDF", "note": "PDF for the accountant"}` and `asked` holds the question text and the three options as shown to the client

#### Scenario: Asked keeps the wording the client saw
- **WHEN** the client answered question 3 and a later upload changed its text
- **THEN** `asked.text` is the text the client saw when answering

#### Scenario: Unknown change for answers
- **WHEN** the kit asks for the answers of a change that was never uploaded
- **THEN** the response is `404`

### Requirement: A new answer id on every client edit
Each time a client answer reaches the team, the first time or as a changed answer, the Hub SHALL give it a new `answerId`, and the answer SHALL be pending again.

#### Scenario: Edited answer gets a new id
- **WHEN** the kit pulled answer `a-1` of question 3 and the client then changes the answer
- **THEN** the pending list holds question 3 with an `answerId` other than `a-1`

### Requirement: Marking answers as pulled
`POST /api/v1/changes/{change}/answers/pulled` SHALL, for each item whose `answerId` is the current answer of its question, remove the answer from both pending lists and store the item's `synced` as the question's `synced`, and answer `204`. An item whose `answerId` is no longer current SHALL be ignored.

#### Scenario: Pulled answer leaves the pending lists
- **WHEN** the kit marks question 3 with its current `answerId` and `synced` "A, X — PDF (client)"
- **THEN** the response is `204`, question 3 is in neither pending list, and its `synced` is "A, X — PDF (client)"

#### Scenario: Pulled answer of a removed question
- **WHEN** an upload removed question 7 and the kit marks its pending answer with its current `answerId` as pulled
- **THEN** the response is `204` and the answer leaves the pending lists

#### Scenario: Stale answer id ignored
- **WHEN** the client changed the answer of question 3 after the kit read it, and the kit marks the old `answerId` as pulled
- **THEN** the response is `204` and question 3 stays pending with its new `answerId`
- **AND** its `synced` is unchanged

### Requirement: Synced value of a question
The Hub SHALL keep one `synced` value per question of a change. When the question is put on a link, `synced` SHALL become the question's `answer` from the latest upload (an empty string when blank); each accepted pulled item SHALL replace it.

#### Scenario: Synced set when the question goes on a link
- **WHEN** question 4 has the repository answer "B" in the latest upload and a developer puts it on a new link
- **THEN** the pending answer of question 4, once the client sends one, carries `"synced": "B"`

#### Scenario: Blank repository answer
- **WHEN** question 5 has a blank repository answer and is put on a link
- **THEN** its pending answer carries `"synced": ""`

### Requirement: Archiving a change
`POST /api/v1/changes/{change}/archive` SHALL mark the change archived, close every open link of the change, and answer `204`. A change never uploaded SHALL be answered with `404`.

#### Scenario: Archive closes links
- **WHEN** the kit archives "add-export", which has one open link
- **THEN** the response is `204`, `GET /api/v1/changes/add-export` returns `"archived": true` and the link with `"open": false`

#### Scenario: Archive twice
- **WHEN** the kit archives "add-export", which is already archived
- **THEN** the response is `204` and nothing changes

#### Scenario: Archive of an unknown change
- **WHEN** the kit archives a change that was never uploaded
- **THEN** the response is `404`

### Requirement: Round trip with sdd-kit
The Hub SHALL work with the Hub module of sdd-kit 0.10.0 unchanged: `hub.mjs upload`, `status` and `pull` run against the Hub succeed, and a sent client answer is written into `clarifications.md`.

#### Scenario: Client answer reaches the repository
- **WHEN** a project with sdd-kit 0.10.0 uploads a change with question 1, a developer puts question 1 on a link, the client sends option B, and the kit runs `hub.mjs pull`
- **THEN** question 1 in `clarifications.md` holds the client's answer B
- **AND** a second `hub.mjs pull` finds nothing pending
