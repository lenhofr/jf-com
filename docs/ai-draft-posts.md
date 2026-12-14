# AI blog drafts

Once a week a GitHub Action asks an AI agent to research a current story and
draft a blog post in Jesse's voice. The draft lands in Decap's **In review**
column like any post an editor saved. Jesse edits it, then publishes or deletes
it. **Nothing the automation does can reach the live site**: a post goes live
only when Jesse (or anyone with write access) publishes it, which merges the
pull request.

Live since 2026-11-09. Since 2026-12-08 the drafting is done by the
`blog-drafter` agent in [`lenhofr/agent-platform`](https://github.com/lenhofr/agent-platform),
on Amazon Bedrock AgentCore Runtime (OpenSpec change
`update-ai-drafts-use-agent-platform`). Before that, a Node script in this repo
did it; see [The old pipeline](#the-old-pipeline).

## Contents

- [The pieces](#the-pieces)
- [How a run works](#how-a-run-works)
- [Guardrails](#guardrails)
- [Reviewing a draft](#reviewing-a-draft)
- [Running it and changing it](#running-it-and-changing-it)
- [AWS access](#aws-access)
- [Cost](#cost)
- [Known limitations](#known-limitations)
- [Troubleshooting](#troubleshooting)
- [The old pipeline](#the-old-pipeline)

## The pieces

| Where                                                                       | What it is                                                                                                             |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/draft-posts.yml` (this repo)                             | The schedule, the queue check, AWS sign-in and the call to the agent.                                                  |
| `agents/blog-drafter/` (agent-platform)                                     | The agent: prompt, research tools, draft checks, opening the PR.                                                       |
| `agents/blog-drafter/src/blog_drafter/clients/jf-com.yaml` (agent-platform) | Everything jf-specific: persona, audience, compliance rules, word limits, PR format.                                   |
| `frontend/src/data/site.ts`, `content/blog/` (this repo)                    | Categories and published posts. The agent reads them from `main` on every run, as the category list and style samples. |
| `.github/workflows/deploy.yml` (this repo)                                  | Builds every PR, which runs the site's post validator. A malformed draft gets a red check.                             |
| `frontend/public/admin/config.yml` (this repo)                              | Decap's config. `publish_mode: editorial_workflow` is what makes PRs show up as review entries.                        |

```mermaid
flowchart LR
  subgraph gh["GitHub: lenhofr/jf-com"]
    wf["Actions<br/>draft-posts.yml"]
    pr["Pull request<br/>cms/blog/&lt;slug&gt;<br/>labels: decap-cms/pending_review, ai-draft"]
    main["main"]
    deploy["Actions<br/>deploy.yml"]
  end

  subgraph aws["AWS 923988301699 (rjl-ai-dev), agent-platform"]
    role["IAM role<br/>agent-platform-client-jf-com"]
    agent["AgentCore Runtime<br/>blog-drafter"]
    models["Bedrock<br/>Sonnet 4.6, then Ergo"]
    search["AgentCore<br/>Web Search"]
    gw["AgentCore Gateway<br/>GitHub tools + token"]
  end

  sites["News, court,<br/>legislature pages"]
  decap["Decap CMS<br/>jesseforeman.com/admin"]
  jesse(["Jesse"])
  site["jesseforeman.com"]

  wf -- "OIDC" --> role -- "invoke" --> agent
  agent --> models
  agent --> search
  agent -- "fetch_page" --> sites
  agent --> gw -- "reads main, opens" --> pr
  pr -- "shows in In review" --> decap
  pr --> deploy
  jesse -- "edits, publishes" --> decap
  decap -- "Publish = merge" --> main
```

## How a run works

```mermaid
sequenceDiagram
  autonumber
  participant Cron as Schedule / manual run
  participant WF as draft-posts.yml
  participant GH as GitHub
  participant Agent as blog-drafter (AgentCore)
  participant Model as Bedrock model

  Cron->>WF: Monday 05:17 UTC, or workflow_dispatch (optional topic)
  WF->>GH: count open PRs labelled ai-draft
  alt 10 or more open and no topic given
    WF-->>Cron: skip (notice in the run log)
  end
  WF->>Agent: invoke {client: jf-com, topic, open_pr: true} (OIDC role)
  Agent->>GH: read categories, published posts, open cms/blog/* PRs (gateway)
  loop research, write, check (16 research calls, 24 model calls max)
    Agent->>Model: prompt + tools
    Model->>Agent: web_search / fetch_page / submit_draft
    Agent-->>Model: results, or the draft's problems to fix
  end
  Agent->>GH: branch cms/blog/SLUG, commit the post, open PR, add labels (gateway)
  Agent-->>WF: status, PR link, stats
  Note over GH: deploy.yml builds and validates the PR, like any CMS PR
```

- **Queue check.** If 10 or more AI drafts are already waiting
  (`MAX_OPEN_DRAFTS` in the workflow), nobody is reading them, so the scheduled
  run skips instead of piling up more. A manual run with a topic always goes
  ahead.
- **Pending topics.** The agent reads every open `cms/blog/*` pull request (AI
  drafts and Jesse's own unpublished drafts), so it won't pick a topic already
  waiting for review. Closed drafts are not on that list, so their topic can
  come back.
- **The PR.** Branch name, title and labels are exactly what Decap creates for
  its own entries, which is all Decap needs to show it on the board. The agent
  opens it through the agent-platform gateway, with a GitHub token stored in
  AgentCore Identity; the workflow never has write access to this repo.
- **Result.** The run log and the run summary show the draft's title, the PR
  link, the research done, the model used, the time and an estimated cost. If
  the agent returns no draft, the run fails and shows its error and research
  log.

## Guardrails

Important rules are checked in code, not just asked for in the prompt. A draft
that fails a check goes back to the model with the specific problems, the way
an editor would send it back. The checks are in agent-platform's
`agents/blog-drafter/src/blog_drafter/checks.py`.

| Check                  | Rule                                                                                                                                                                                                                           |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fields                 | Title, slug, category, excerpt, body, sources and reviewer notes are all present.                                                                                                                                              |
| Slug                   | Lowercase and hyphens, not used by a published post or a pending draft.                                                                                                                                                        |
| Category               | One of `postCategories` in `frontend/src/data/site.ts`.                                                                                                                                                                        |
| No raw HTML            | The site doesn't render it.                                                                                                                                                                                                    |
| Length                 | 600 to 1,250 words (the prompt asks for 700 to 1,100).                                                                                                                                                                         |
| Sources are real       | Every link in the body and every listed source must be a page `fetch_page` read in this run.                                                                                                                                   |
| Inline citations       | The body links at least one source.                                                                                                                                                                                            |
| No dashes              | No em dash (—) or en dash (–) in the title, excerpt or body.                                                                                                                                                                   |
| No obvious AI phrasing | None of: "it's not X, it's Y", "not just X, but Y", "here's what/why/how", "let's dive/unpack", "delve", "deep dive", "in today's…", "game-changer", "the bottom line", "key takeaways", "in conclusion", "it's worth noting". |

The dash and phrasing checks skip blockquotes, quoted speech and link URLs, so
quotes from sources stay word for word. After the PR opens, `deploy.yml` runs
the site's own validator (`generate-posts.mjs`) as part of its build.

**What the checks can't catch.** They prove a link was read, not that the page
says what the post claims. They can't tell a primary source from an outlet
re-reporting it, or catch a confident generalisation with no citation. That is
what Jesse's review is for, and why the reviewer notes exist.

## Reviewing a draft

```mermaid
flowchart LR
  pr["AI draft PR opened"] --> board["Decap: In review"]
  board --> read["Read the PR description:<br/>reviewer notes + sources"]
  read --> edit["Edit in Decap,<br/>check flagged claims"]
  edit --> decide{"Worth publishing?"}
  decide -- "yes" --> pub["Publish<br/>(merges the PR, deploys)"]
  decide -- "no" --> del["Delete entry<br/>(closes the PR)"]
```

- **The notes are on GitHub, not in Decap.** Decap's editor shows the post only.
  The reviewer notes, sources and the AI warning are in the pull request
  description: `https://github.com/lenhofr/jf-com/pulls?q=label:ai-draft`.
  Read them before editing.
- **Check the flagged claims.** The model often reaches a story through an
  outlet re-reporting it because the original site blocked it. The notes say
  when that happened.
- **Check the date.** Drafts are written about fast-moving stories. Anything
  "pending" or "expected" may have changed before Jesse gets to it.
- **Add an image** if wanted; otherwise the post uses generated art.
- **Delete what isn't worth it.** Deleting a draft frees its queue slot. Its
  topic may come back in a later run, since only open drafts are excluded.

AI drafts have no byline. If Jesse wants his name on one, he sets **Byline** in
Decap before publishing, usually to "reviewed and approved".

AI drafts don't carry the `<!-- GHOSTWRITTEN -->` flag described in
[`content/README.md`](../content/README.md#review-flags). The pull request is
the review gate instead: an unpublished draft never reaches `main`, so there is
nothing for the build to warn about.

## Running it and changing it

**Schedule.** Mondays at 05:17 UTC (12:17am Eastern in winter, 1:17am in
summer). GitHub often starts scheduled runs hours late, so the early slot gets
the draft into the queue by Monday morning.

**Request a draft (Jesse):** in the CMS, press **Request a draft** (bottom
right), or open `https://jesseforeman.com/admin/request/`. Type the topic and
press **Draft it**. The page starts the workflow below with that topic, using
the CMS sign-in, and shows progress. When the draft is ready, it links the
draft in the CMS and its pull request (reviewer notes and sources). Only GitHub
accounts with write access to the repo can start a run. While a run is going,
the page shows it instead of the form, because GitHub would cancel a request
queued behind another. Spec: OpenSpec change `add-draft-request-page`.

**Run it now:**

```sh
gh workflow run draft-posts.yml --ref main                           # agent picks the topic
gh workflow run draft-posts.yml --ref main -f topic="<what to write about>"
gh run watch                                                           # follow it
```

Or use **Actions → draft-posts → Run workflow** on GitHub. Runs must be on
`main`: the AWS role trusts nothing else. Runs share a concurrency group, so a
second run waits for the first.

**Settings:**

| Setting                                          | Where                                                        | Now                              |
| ------------------------------------------------ | ------------------------------------------------------------ | -------------------------------- |
| Schedule                                         | `cron` in `draft-posts.yml`                                  | Mondays 05:17 UTC                |
| Open-draft limit                                 | `MAX_OPEN_DRAFTS` in `draft-posts.yml`                       | 10                               |
| Persona, audience, rules, word limits, PR format | agent-platform `clients/jf-com.yaml`                         |                                  |
| Voice rules, research instructions               | agent-platform `blog_drafter/prompt.py`                      |                                  |
| Enforced checks                                  | agent-platform `blog_drafter/checks.py`                      |                                  |
| Models                                           | agent-platform `DEFAULT_MODELS` in `blog_drafter/service.py` | Sonnet 4.6, falling back to Ergo |
| Research budget, model calls                     | agent-platform `blog_drafter/agent.py`                       | 16, 24                           |

Changes on the agent-platform side take effect when it is redeployed
(`scripts/deploy-agent.sh blog-drafter` there). No change in this repo is
needed.

**Repository settings:**

| Name                       | Kind     | What it is                                                                                                         |
| -------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `AGENT_PLATFORM_ROLE_ARN`  | secret   | `arn:aws:iam::923988301699:role/agent-platform-client-jf-com`                                                      |
| `BLOG_DRAFTER_RUNTIME_ARN` | variable | The agent's runtime ARN (`terraform output -raw agent_runtime_arn` in agent-platform `agents/blog-drafter/infra`). |

## AWS access

- The workflow signs in to account 923988301699 (rjl-ai-dev) with GitHub OIDC,
  as `agent-platform-client-jf-com`. That role can invoke the blog-drafter
  runtime and nothing else, and only runs on jf-com's `main` may assume it. It
  is defined in agent-platform's `agents/blog-drafter/infra/clients.tf`.
- The agent's own role can call its Bedrock models, AgentCore Web Search and
  the agent-platform gateway. It reaches GitHub only through the gateway's
  tools, which can read files and open, but never merge, pull requests.
- The GitHub token is a fine-grained token on `lenhofr/jf-com` only, in the
  Secrets Manager secret `agent-platform/github-jf-com`. PRs show its owner as
  author until a GitHub App replaces it.
- Logs: CloudWatch `/aws/bedrock-agentcore/runtimes/blog_drafter-*`. Traces of
  every model, search and tool call: CloudWatch > GenAI Observability.

## Cost

A draft costs about $0.15 to $0.20 in model tokens (Sonnet 4.6, mostly cached
input), plus well under a cent for AgentCore Runtime and Web Search. On the
weekly schedule that is under $1 a month. It is billed to 923988301699, and is
not yet split out per client there.

## Known limitations

- **Some sites can't be read.** AP, Gannett papers (USA Today, Courier
  Journal), Justia, MSN and The Athletic block automated reading. The agent
  then uses other outlets' coverage and says so in its notes. AgentCore's
  managed browser was tried and didn't get past them either.
- **Unsourced generalisations** ("programs will…", "families should…") still
  appear. They aren't factual claims the link check can test.
- **Drafts run long,** usually 1,050 to 1,250 words; the first submission is
  often sent back for length.
- **Reviewer notes are only on GitHub,** not in Decap.
- **The GitHub token expires**, and PRs stop opening when it does.

## Troubleshooting

| Symptom                                                    | Likely cause and fix                                                                                                                                  |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| "AI drafts are already awaiting review; skipping."         | 10 drafts are open. Publish or delete some in Decap, or run manually with a topic.                                                                    |
| Fails at "Configure AWS credentials"                       | The run isn't on `main`, `AGENT_PLATFORM_ROLE_ARN` is wrong, or the role changed in agent-platform.                                                   |
| `AccessDeniedException` on invoke                          | `BLOG_DRAFTER_RUNTIME_ARN` doesn't match the deployed runtime (it changes if the runtime is recreated).                                               |
| "blog-drafter returned failed: no valid draft"             | The model kept failing a check. The run log lists the research it did; CloudWatch has the rejected drafts' problems. Run it again.                    |
| "blog-drafter returned failed: ToolError: github\_\_\_..." | The gateway couldn't reach GitHub, usually an expired or under-permissioned token. Replace the value in `agent-platform/github-jf-com` (key `token`). |
| Red `deploy` check on a draft PR                           | The draft broke a rule in `generate-posts.mjs` that the agent doesn't check. Fix the post in Decap, and add the check to the agent.                   |

## The old pipeline

Until the switch is confirmed by two scheduled runs, the previous drafter is
still in the repo but unused:

- `automation/draft-posts/draft-post.mjs`: the Node drafting script;
- `infra/drafts-bedrock/`: its role and application inference profile in
  217354297026;
- the secrets `AWS_DRAFTS_ROLE_ARN` and `DRAFT_POSTS_TOKEN`, and the variables
  `DRAFT_MODEL_ID` and `DRAFT_INFERENCE_PROFILE_ARN`.

To roll back, restore the previous `draft-posts.yml` from git history. All of
the above is removed in the change's last task.
