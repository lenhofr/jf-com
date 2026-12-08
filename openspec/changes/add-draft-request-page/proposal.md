# Change: Let Jesse request an AI draft on a topic

## Why
Jesse can't ask for a post about something he cares about. The `draft-posts`
workflow takes a topic, but only from the GitHub Actions tab or the `gh` CLI,
which he doesn't use. Today he waits for Monday's run to pick its own topic, or
asks Rob to start a run. He already works in Decap (`/admin/`), so a request
form belongs next to it.

## What Changes
- New page at `https://jesseforeman.com/admin/request/`, linked from the Decap
  header. It has one field, "What should the post be about?", and a "Draft it"
  button.
- The page reuses Jesse's Decap sign-in, the GitHub token Decap already holds
  in the browser. It starts the existing `draft-posts` workflow on `main` with
  his topic. A signed-out visitor is sent to `/admin/` to sign in first.
- While the run works (one to three minutes), the page shows its progress. When
  it finishes, it links the new draft in Decap and on GitHub. If the run fails,
  it says so plainly and links the run log.
- Only one request at a time. If a `draft-posts` run is already queued or
  running, the page shows that run instead of the form, because GitHub cancels
  a waiting run when another is queued behind it.
- Nothing else changes: the same workflow, agent, checks and review gate. The
  draft lands in "In review" like every other draft, and only publishing in
  Decap puts it on the site.

## Impact
- Affected specs: `draft-requests` (new)
- Affected code: `frontend/public/admin/request/index.html` (new, static, like
  the Decap page), `frontend/public/admin/index.html` (header link)
- No new infrastructure, secrets or sign-in. GitHub decides who can start a
  run: only repository collaborators with write access (today `lenhofr` and
  `BarristerBooster`).
- May need a wider OAuth scope in `lenhofr/cms-oauth`. Today the broker asks
  for `public_repo`. Whether that is enough to start a workflow is verified
  first; see design.md.

## Non-Goals
- Choosing the model, length or other options from the page. The topic is the
  only input.
- Request history beyond what GitHub keeps (Actions runs, draft PRs).
- Email or text notifications when a draft is ready.
- Editing the agent's prompt or the client profile from the page.
