# Page content files: content/pages/

Approved copy changes for the site's pages, one small JSON file per page. Barrister Booster's review portal writes them: an attorney approves the exact text there, and the portal opens a pull request that adds or edits one file in `content/pages/`. **Those pull requests only ever touch `content/pages/`**, never the site's code or design. Merging one deploys it, like any merge to `main`.

No file means the page is exactly as it is in the code.

New pages are different: Barrister Booster adds those as guides under `/legal` and `/nfl-agent`, one file each in `content/guides/`. See [guides.md](guides.md). Its pull requests only ever touch `content/pages/` and `content/guides/`.

Barrister Booster's code depends on this format, so don't rename anything. Its copy of this contract is `docs/handoffs/jf-com-page-content.md` in the barrister-booster repo.

## Which file

| Route                      | File                                                   |
| -------------------------- | ------------------------------------------------------ |
| `/`                        | `content/pages/home.json`                              |
| `/legal`                   | `content/pages/legal.json`                             |
| `/nfl-agent`               | `content/pages/nfl-agent.json`                         |
| any other page             | `content/pages/<route without the leading slash>.json` |
| a blog post `/blog/<slug>` | `content/pages/blog/<slug>.json`                       |

## What's in one

```json
{
  "route": "/legal",
  "title": "…",
  "description": "…",
  "intro": "First paragraph.\n\nSecond paragraph.",
  "faq": [{ "q": "…", "a": "…" }],
  "source": {
    "proposalId": "2026-12-14-legal",
    "approvedBy": "Jesse Foreman",
    "approvedAt": "2026-12-18T15:04:05.000Z"
  }
}
```

Only `route` is required.

| Field         | What it does                                                                                                                                                                                                                 |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `route`       | The page. Must match the file's name.                                                                                                                                                                                        |
| `title`       | Replaces the page's `<title>`, its share titles (`og:title`, `twitter:title`) and the name in its structured data. Used exactly as given: the site doesn't add its name.                                                     |
| `description` | Replaces the meta description and share descriptions.                                                                                                                                                                        |
| `intro`       | Replaces the opening paragraph under the page's H1, with the same styling. On a blog post, replaces the post's first paragraph (or goes first, if the post starts with something else, like a list).                         |
| `faq`         | Adds a "Frequently asked questions" section at the end of the page's main content, with every answer visible, and adds the questions to the page's FAQPage structured data. On a page that already has an FAQ, they join it. |
| `source`      | Where the text came from. Never shown on the page or sent to the browser.                                                                                                                                                    |

The text is **plain text**: no HTML and no markdown. A blank line starts a new paragraph in `intro` and in an FAQ answer; other line breaks and repeated spaces become one space. The site only ever renders it as text.

## What fails the build

`frontend/scripts/generate-pages.mjs` checks every file on each build (and on each pull request) and fails, naming the file and the problem, when a file:

- isn't valid JSON, or isn't a JSON object;
- has a key that isn't listed above, including inside `faq` entries and `source`, or a field of the wrong type;
- has an empty `title`, `description` or `intro` (leave the field out instead), or an empty `faq` list;
- has no `route`, a `route` that doesn't match its file's name, or a route the site doesn't have (including a draft or deleted blog post);
- has an empty `q` or `a`, or more than 20 FAQ entries;
- contains `[VERIFY` anywhere, in any case: an unfilled fact placeholder must never go live;
- contains `<` followed by a letter, `/` or `!` anywhere: no HTML. A `<` on its own, as in "fees are < 3%", is fine.

After rendering, the build also checks that each page with a file has its intro, FAQ questions and answers in its prerendered HTML, and that its FAQ is in its structured data.

## How it works

- `generate-pages.mjs` runs before every build and dev server, after `generate-posts.mjs`, and writes `frontend/src/data/pages.generated.json` (not committed). The static routes are the keys of `pageMeta` in `frontend/src/data/seo.ts`.
- `metaForPath` in `seo.ts` applies `title` and `description`, so the browser and the prerendered HTML agree.
- `PageIntro` and `PageFaq` in `frontend/src/components/site/PageContent.tsx` render the text. `SiteLayout` places the FAQ.
- `frontend/src/lib/structured-data.ts` adds the FAQ to the page's one FAQPage, in the single JSON-LD block.

## Tests

`cd frontend && npm run test:pages` checks every rule above, then builds the site with the fixtures in `frontend/tests/fixtures/pages/` (not real page files) into a temporary folder and checks the HTML and structured data. Then it rewrites `pages.generated.json` from the real `content/pages/`.
