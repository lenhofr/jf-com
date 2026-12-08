# Change: Draft blog posts with the agent-platform blog drafter

## Why
The weekly AI drafts are written by `automation/draft-posts/draft-post.mjs`, a
Node script that runs inside the GitHub Action and calls Bedrock in account
217354297026. The same job now exists as a reusable agent, `blog-drafter`, in
`lenhofr/agent-platform`, deployed on Amazon Bedrock AgentCore Runtime in
rjl-ai-dev (923988301699). Compared with the script it:

- searches with AgentCore Web Search instead of Bing's unofficial RSS feeds. It
  finds primary sources Bing missed, such as Kentucky Supreme Court opinions
  and Federal Register notices;
- falls back from Sonnet 4.6 to Amazon Ergo when a model call fails, so a
  throttled or blocked Anthropic model doesn't stop the drafts;
- records a trace of every model, search and tool call in CloudWatch;
- can be called by anything with the right IAM permission, which is what the
  planned on-demand trigger for Jesse needs.

Keeping both means two copies of the prompt, the checks and the PR format to
keep in step. jf-com should become a client of the agent and drop its own copy.

The agent was verified on 2026-12-07: it opened jf-com#73 itself, which passes
the deploy check, and cloud runs returned accepted drafts in about 80 seconds.

## What Changes
- `draft-posts.yml` keeps its schedule (Mondays 13:00 UTC), the manual `topic`
  input and the five-draft queue limit. It replaces the Node drafting steps with
  one call: OIDC into rjl-ai-dev, then `bedrock-agentcore invoke-agent-runtime`
  on `blog-drafter` with `{"client": "jf-com", "topic": ..., "open_pr": true}`.
- The agent opens the review pull request itself, through the agent-platform
  gateway. The PR is unchanged: branch `cms/blog/<slug>`, title
  `Create Blog post “<slug>”`, labels `decap-cms/pending_review` and `ai-draft`,
  and one file, `content/blog/<slug>.md`. Decap shows it in "In review" as
  before, and `deploy.yml` builds and validates it as before.
- The workflow fails, with the agent's error in the log, when the agent returns
  no draft. On success it prints the PR link.
- The workflow's AWS role lives in agent-platform (`agent-platform-client-jf-com`
  in 923988301699). It can only invoke `blog-drafter`, and only from jf-com's
  `main` branch.
- **Removed after two successful scheduled runs:**
  - `automation/draft-posts/` and `infra/drafts-bedrock/`;
  - in 217354297026, the `jf-com-drafts` role and the application inference
    profile;
  - the repo secret `AWS_DRAFTS_ROLE_ARN` and the variables `DRAFT_MODEL_ID` and
    `DRAFT_INFERENCE_PROFILE_ARN`;
  - in 923988301699, the role left over from before the November move.

## Impact
- Affected specs: `ai-blog-drafts` (new; documents the drafting pipeline, which
  had no spec)
- Affected code: `.github/workflows/draft-posts.yml`, `docs/ai-draft-posts.md`,
  `openspec/project.md`; later removal of `automation/draft-posts/`
- Affected infrastructure: a caller role in agent-platform (923988301699); later
  removal of `infra/drafts-bedrock/` (217354297026)
- New dependency: `lenhofr/agent-platform`, its `blog_drafter` runtime and its
  gateway. When they're down, drafts stop. The site is unaffected.

## Non-Goals
- The on-demand trigger for Jesse (a separate change; it calls the same agent).
- PR authorship. The agent's PRs show the owner of the GitHub token, as the
  script's PRs already do. A GitHub App will fix both.
- Changing the prompt, the checks or the post format.
