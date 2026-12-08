## ADDED Requirements

### Requirement: Scheduled and requested drafts
The system SHALL draft one blog post every Monday at 13:00 UTC, and on a manual
run of the `draft-posts` workflow, optionally with a topic. Without a topic,
the drafter picks a recent development relevant to the site's readers that
isn't covered by a published post or an open draft.

#### Scenario: Weekly run
- **WHEN** the Monday schedule fires and fewer than five AI drafts are open
- **THEN** one draft is produced for review

#### Scenario: Manual run with a topic
- **WHEN** someone runs the workflow with a topic
- **THEN** the draft is about that topic, and the queue limit does not apply

### Requirement: Review queue limit
The system SHALL skip a scheduled run when five or more pull requests labelled
`ai-draft` are open, and say so in the run log.

#### Scenario: Queue full
- **WHEN** the schedule fires with five or more open AI drafts
- **THEN** no draft is produced and the run notes that drafts are awaiting review

### Requirement: Drafting by the agent-platform blog drafter
The system SHALL produce drafts by invoking the `blog-drafter` agent on Amazon
Bedrock AgentCore Runtime (`lenhofr/agent-platform`, account 923988301699) with
client `jf-com`. The workflow SHALL authenticate with GitHub OIDC to a role that
can only invoke that agent, and only from jf-com's `main` branch. It SHALL hold
no long-lived AWS keys.

#### Scenario: Successful run
- **WHEN** the agent returns `status: pr_opened`
- **THEN** the workflow succeeds and logs the pull request link

#### Scenario: Agent failure
- **WHEN** the agent returns `status: failed`, or the invocation errors
- **THEN** the workflow fails and its log shows the agent's error

### Requirement: Drafts arrive as Decap review entries
Each draft SHALL be a pull request against `main` from branch `cms/blog/<slug>`,
titled `Create Blog post “<slug>”`, labelled `decap-cms/pending_review` and
`ai-draft`, and adding only `content/blog/<slug>.md`. Its description SHALL
warn that the content is AI-generated and unchecked, and list the reviewer
notes and sources. No automation SHALL merge it. A post reaches the site only
when a person publishes it in Decap or merges the pull request.

#### Scenario: Draft in the review column
- **WHEN** a draft pull request is opened
- **THEN** it appears in Decap's "In review" column and its `deploy` check builds and validates the post

#### Scenario: Nothing publishes on its own
- **WHEN** a draft is opened and nobody acts on it
- **THEN** the live site is unchanged

### Requirement: Draft quality checks
The drafter SHALL refuse to submit a draft that:
- links a page it did not read in that run, or links no source inline;
- falls outside 600 to 1,250 words;
- contains raw HTML;
- uses an unknown category, or a slug that is taken or malformed;
- contains em or en dashes outside quotations, or other listed stock AI phrasing.

The drafter SHALL be told to revise it instead.

#### Scenario: Draft cites an unread page
- **WHEN** a submitted draft links a URL the drafter did not fetch
- **THEN** the draft is sent back with that URL named, and is not opened as a pull request
