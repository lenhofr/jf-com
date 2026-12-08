# Design: draft request page

## Context
- Drafts come from `.github/workflows/draft-posts.yml`. It takes an optional
  `topic` input, signs in to AWS with OIDC (only on `main`), invokes the
  agent-platform `blog-drafter`, and the agent opens a Decap review PR. A
  manual run with a topic ignores the open-draft limit.
- Decap (`/admin/`) signs editors in with GitHub through the shared broker
  `cms-auth.lenhof.dev` (`lenhofr/cms-oauth`). It stores the resulting OAuth
  token in `localStorage` (`decap-cms-user`). The broker requests the
  `public_repo` scope; jf-com is public.
- The workflow's concurrency group queues a second run behind the first, and
  cancels a waiting run when a third is queued.

## Options considered

| Option | How | For | Against |
| --- | --- | --- | --- |
| **A. Start the workflow from the page (chosen)** | `POST /repos/lenhofr/jf-com/actions/workflows/draft-posts.yml/dispatches` with Decap's token | No new infrastructure or sign-in. GitHub enforces who may run it. Every request is an Actions run with a log. | Depends on the token's scope. Progress is polled from GitHub. |
| B. Open a "draft request" issue | The page creates an issue; an `issues` workflow drafts and comments the PR link | Works with `public_repo` for certain. The issue is a request record. | On a public repo anyone can open issues, so the workflow must check the author's permission. More moving parts. |
| C. Call the agent through an AWS API | API Gateway + Lambda in jf-com, invoking blog-drafter | No GitHub Actions latency | New infrastructure and a new way to authenticate Jesse; duplicates the workflow's queue logic. |

A reuses everything that already works. B is the fallback if the scope check
below fails and widening the scope is not wanted.

## Decisions

### Authentication
- The page reads the token from `localStorage` on the same origin, as Decap
  does. It never sends the token anywhere but `api.github.com`.
- **Scope check (first task).** GitHub documents `repo` for classic OAuth
  tokens on the dispatch endpoint. Tested on 2026-12-08: a Decap-issued
  `public_repo` token starts the workflow on this public repo, so the broker
  keeps its narrower scope.
  - If it isn't, change `oauth_scope` in `lenhofr/cms-oauth` to `repo`, which
    also reaches every private repo the editor can see. The safer alternative
    is option B.
  - Decide with Rob before widening.
- The page does no permission check of its own. A dispatch from a user without
  write access fails with 403 or 404, and the page shows "your GitHub account
  can't start drafts".

### Following the run
- The dispatch response doesn't identify the run, so the page finds it as the
  newest `workflow_dispatch` run of `draft-posts.yml` by the signed-in user,
  created after the request (`GET .../actions/runs`). It polls every 10
  seconds.
- **Result.** When the run succeeds, the page finds the PR from the run's
  notice annotation ("Drafted “title” for review: URL"), via the check-run
  annotations API. If that fails, it falls back to the newest open `ai-draft`
  PR created after the request. It links the PR, and the Decap workflow board
  at `/admin/#/workflow`.
- **Statuses shown:** "Starting…" (queued), "Researching and writing… this
  takes 1 to 3 minutes" (in progress), "Ready for review" (success), and
  "Something went wrong" (failure, cancelled or timed out), with a link to the
  run log.

### One at a time
- On load and before submitting, the page lists `queued` and `in_progress`
  runs of `draft-posts.yml`. If there is one, it shows that run's progress and
  disables the form. A request is therefore never queued behind another, and
  never cancelled by GitHub's concurrency rule.

### Input
- One text field, 10 to 300 characters, trimmed. The value is sent as the
  workflow's `topic` input. The workflow already passes it to the agent as
  JSON data through `jq --arg`, never through shell interpolation.

### Page
- Static HTML and plain JavaScript in `frontend/public/admin/request/`, like
  the Decap page: no build step, `noindex`. It uses the site's stylesheet the
  same way the Decap preview finds it. Vite copies it into `dist/` and it
  deploys with the site.
- Decap 3.16.3 has no `CMS.registerAdditionalLink`, so `/admin/index.html`
  adds a fixed "Request a draft" button outside Decap's UI.
- `draft-posts.yml` names each run `Draft: <topic>` (`run-name`). The page uses
  that name to show the topic of a run started elsewhere, and the Actions list
  shows it too.

## Risks
- **Token in localStorage.** Already true for Decap. The new page adds no new
  storage, and the same SRI and CSP rules apply.
- **GitHub Actions delay.** Manual runs usually start within seconds but can
  lag. The page says "Starting…" until the run begins.
- **Abuse by a collaborator.** Only write collaborators can start runs, and
  each run costs about $0.15. No limit is added beyond one at a time.
