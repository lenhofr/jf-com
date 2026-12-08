# Design: jf-com as a client of the agent-platform blog drafter

## Context
- The agent is `blog_drafter-7g9LRECgPN` on AgentCore Runtime in rjl-ai-dev
  (923988301699), from `lenhofr/agent-platform`. It takes
  `{"client", "topic", "models", "open_pr"}` and returns `status`
  (`pr_opened`, `drafted` or `failed`), the draft, `pr_url` and run stats. A
  run takes 1 to 2 minutes and returns synchronously.
- jf-com's profile (persona, audience, compliance rules, word limits, PR
  format) is `agents/blog-drafter/src/blog_drafter/clients/jf-com.yaml` in
  agent-platform. The categories and published posts used as style samples are
  read from jf-com's `main` at run time, so jf-com stays their source of truth.
- rjl-ai-dev already has a GitHub OIDC provider. It is in an old Terraform
  state (`tf-state-923988301699-us-east-1`, key `jf-com-drafts/`) together
  with the pre-November `jf-com-drafts` role.

## Decisions

### The agent opens the PR, not the workflow
The workflow could instead ask for `open_pr: false` and commit the returned
file itself, as it does today. The agent opens it instead because:
- every trigger then gets the same PR from one code path: the schedule, the
  manual run and the planned on-demand trigger, which won't run in Actions;
- the workflow no longer needs repo write access or `DRAFT_POSTS_TOKEN`. It
  only reads the PR list for the queue check, which `GITHUB_TOKEN` can do;
- validation is unchanged: `deploy.yml` runs on every PR to `main`, and its
  build runs the post validator. A malformed draft gets a red check, as it
  would today.

Cost: one more way for drafting to fail (the gateway). The workflow reports the
agent's error, and the PR format is covered by the agent's own checks.

### The caller role belongs to agent-platform
The role jf-com assumes is defined in agent-platform, next to the agent it
grants access to: the provider grants access, and the client holds only the
role ARN. jf-com then has no Terraform for drafting at all.

- Trust: `repo:lenhofr/jf-com:ref:refs/heads/main` (scheduled and manual runs
  both run on `main`), audience `sts.amazonaws.com`.
- Permissions: the `agent-platform-invoke-blog-drafter` policy only.
- The existing OIDC provider is moved into agent-platform's platform state by
  `terraform state rm` from the old state and `import` into the new one. It is
  never deleted. The old `jf-com-drafts` role is then deleted, along with that
  state.

### Keep the old pipeline until the new one has run twice
The Node script and its role stay in place, unused, until two scheduled runs
have produced drafts through the agent. Rollback until then is reverting the
workflow file. Removal is the last task.

## Risks
- **Cost tracking.** Drafts were tagged `app = jf-com-drafts` through an
  application inference profile. Agent-platform calls the models directly, so
  token spend in 923988301699 isn't split per client yet. At about $0.15 to
  $0.20 a draft this is minor. An application inference profile per agent can
  be added in agent-platform later.
- **Queue limit.** The limit is ten and six AI drafts are open, so the next
  scheduled runs will draft rather than skip. The first test is a manual run
  with a topic, which adds a draft to Jesse's queue.
- **Model access in rjl-ai-dev.** Its Anthropic quota was cut to zero once.
  The fallback to Ergo covers that.
