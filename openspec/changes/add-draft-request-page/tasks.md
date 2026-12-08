## 1. Verify access
- [ ] 1.1 (Verified on first real use: Rob chose to find out live) With a Decap-issued `public_repo` token, call the `draft-posts.yml` dispatch endpoint (with `topic` empty and the run cancelled at once, or against a test workflow). Record whether it succeeds.
- [ ] 1.2 If it fails: decide with Rob between widening `oauth_scope` in `lenhofr/cms-oauth` to `repo` and switching to option B (issue-based requests); update design.md
- [x] 1.3 Confirm `CMS.registerAdditionalLink` exists in Decap 3.16.3 (it doesn't; a fixed button on `/admin/` links the page instead)

## 2. Page
- [x] 2.1 `frontend/public/admin/request/index.html`: sign-in check, the form with 10 to 300 character validation, dispatch, run discovery, polling, result and error states, `noindex`
- [x] 2.2 One-at-a-time guard: show an active `draft-posts` run instead of the form
- [x] 2.3 Find the PR link from the run's annotation, falling back to the newest `ai-draft` PR
- [x] 2.4 Header link from Decap (`frontend/public/admin/index.html`)

## 3. Verify
- [ ] 3.1 As Jesse's account (or a write collaborator): request a topic, see progress, get a working link to the draft in Decap. Done locally in headless Chrome with Rob's token (`repo` scope): opened #78; still to do through Decap's own sign-in
- [x] 3.2 While a run is active, a second visitor sees the active run, not the form
- [ ] 3.3 Signed out: redirected to sign in (done). A non-collaborator's token: shown the "can't start drafts" message (not tested).
- [x] 3.4 Update `docs/ai-draft-posts.md` (Running it) with the page
