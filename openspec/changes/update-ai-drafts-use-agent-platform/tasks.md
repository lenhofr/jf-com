## 1. Caller access (lenhofr/agent-platform)
- [x] 1.1 Merge agent-platform#3 so `main` matches the deployed runtime
- [x] 1.2 Move the GitHub OIDC provider in 923988301699 into agent-platform's platform state (`state rm` from `jf-com-drafts/`, `import` into platform)
- [x] 1.3 Add role `agent-platform-client-jf-com` (trust: lenhofr/jf-com `main`; policy: invoke blog-drafter) and output its ARN

## 2. Workflow (jf-com)
- [x] 2.1 Rewrite `draft-posts.yml`: queue check with `GITHUB_TOKEN`, OIDC into 923988301699, invoke the runtime, fail on `status: failed`, print the PR link
- [x] 2.2 Add repo secret `AGENT_PLATFORM_ROLE_ARN` and variable `BLOG_DRAFTER_RUNTIME_ARN`
- [x] 2.3 Update `docs/ai-draft-posts.md` and `openspec/project.md` to describe the new pipeline

## 3. Verify
- [x] 3.1 Manual run with a topic: a `cms/blog/<slug>` PR with both labels, a green `deploy` check, and the draft in Decap "In review"
- [ ] 3.2 Two scheduled runs that produce drafts (or, while the queue is full, skip with the queue notice)

## 4. Remove the old pipeline (after 3.2)
- [ ] 4.1 Delete `automation/draft-posts/` and `infra/drafts-bedrock/`; destroy the 217354297026 role and application inference profile
- [ ] 4.2 Remove secrets `AWS_DRAFTS_ROLE_ARN` and `DRAFT_POSTS_TOKEN` and variables `DRAFT_MODEL_ID` and `DRAFT_INFERENCE_PROFILE_ARN`
- [ ] 4.3 Delete the old `jf-com-drafts` role in 923988301699 and its `jf-com-drafts/` state
