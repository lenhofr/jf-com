## ADDED Requirements

### Requirement: Draft request page
The site SHALL provide a page at `/admin/request/` where a signed-in editor
enters a topic and starts an AI draft about it. The page SHALL be linked from
the Decap admin, and SHALL NOT be indexed by search engines.

#### Scenario: Requesting a draft
- **WHEN** a signed-in editor enters a topic and presses "Draft it"
- **THEN** the `draft-posts` workflow starts on `main` with that topic as its `topic` input

#### Scenario: Topic length
- **WHEN** the topic is shorter than 10 or longer than 300 characters after trimming
- **THEN** the page doesn't start a run and says what length is accepted

### Requirement: Sign-in and permission
The page SHALL use the editor's existing Decap GitHub sign-in, with no separate
account or password. Starting a run SHALL be limited to GitHub users with write
access to `lenhofr/jf-com`, as enforced by GitHub.

#### Scenario: Not signed in
- **WHEN** a visitor opens the page without a Decap sign-in
- **THEN** the page sends them to `/admin/` to sign in, and doesn't show the form

#### Scenario: No write access
- **WHEN** a signed-in user without write access submits a topic
- **THEN** no run starts, and the page says their GitHub account can't start drafts

### Requirement: Progress and result
After a request, the page SHALL show the run's progress until it ends. On
success it SHALL link the new draft in Decap's workflow board and its pull
request. On failure it SHALL say the draft could not be made and link the run
log.

#### Scenario: Draft ready
- **WHEN** the requested run succeeds
- **THEN** the page shows "Ready for review" with links to the draft in Decap and on GitHub

#### Scenario: Run fails
- **WHEN** the requested run fails or is cancelled
- **THEN** the page shows that the draft could not be made, with a link to the run log

### Requirement: One request at a time
The page SHALL NOT start a run while a `draft-posts` run is queued or in
progress. It SHALL show that run's progress instead of the form.

#### Scenario: A run is already active
- **WHEN** the page is opened, or a topic submitted, while a `draft-posts` run is queued or in progress
- **THEN** the form is unavailable and the active run's progress is shown

### Requirement: Review gate unchanged
A requested draft SHALL go through the same review as scheduled drafts: a Decap
review pull request that only an editor's publish action merges. The page
SHALL NOT publish, merge or edit posts.

#### Scenario: Requested draft
- **WHEN** a requested run succeeds
- **THEN** the draft is a pull request in Decap's "In review" column, and the live site is unchanged until someone publishes it
