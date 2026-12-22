# Guides: content/guides/

Evergreen pages under a practice area, at `/legal/<slug>` and `/nfl-agent/<slug>`, one small JSON file each. Barrister Booster's review portal writes them: it finds questions clients ask AI assistants that no page on the site answers, drafts a page for each, an attorney approves the exact text there, and the portal opens a pull request that adds one file in `content/guides/`. Merging it deploys the guide, like any merge to `main`.

**Barrister Booster's pull requests only ever touch `content/guides/` and `content/pages/`** (see [page-content.md](page-content.md)), never the site's code or design.

Guides are not blog posts. Each is linked from its section's page, which tells readers and search engines it matters; its folder ties it to the right one of Jesse's roles; and it is kept up to date, so it shows a "last reviewed" date rather than a publish date.

No files means the site is exactly as it is without guides. Today there are none.

Barrister Booster's code depends on this format, so don't rename anything. Changes to it need noting on [lenhofr/jf-com#96](https://github.com/lenhofr/jf-com/issues/96).

## Which file

| Route               | File                                   |
| ------------------- | -------------------------------------- |
| `/legal/<slug>`     | `content/guides/legal/<slug>.json`     |
| `/nfl-agent/<slug>` | `content/guides/nfl-agent/<slug>.json` |

`<slug>` is lower-case letters, digits and hyphens, at most 80 characters.

## What's in one

```json
{
  "route": "/legal/uninsured-driver",
  "title": "…",
  "description": "…",
  "intro": "First paragraph.\n\nSecond.",
  "sections": [{ "heading": "…", "body": "…" }],
  "faq": [{ "q": "…", "a": "…" }],
  "lastReviewed": "2026-12-21",
  "source": {
    "proposalId": "2026-12-21-new-uninsured-driver",
    "approvedBy": "Jesse Foreman",
    "approvedAt": "2026-12-21T15:04:05.000Z"
  }
}
```

| Field          | Required | What it does                                                                                                                                                    |
| -------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `route`        | yes      | The guide's address. Must match the file's folder and name.                                                                                                     |
| `title`        | yes      | The guide's H1. Its `<title>` and share titles are this followed by the site's usual ` \| Jesse L. Foreman, Esq.`. Also its name in the Guides list.            |
| `description`  | yes      | The meta description and share descriptions, and the text under the guide's title in the Guides list.                                                           |
| `intro`        | yes      | The paragraphs under the H1.                                                                                                                                    |
| `sections`     | no       | Each is an H2 (`heading`) followed by its paragraphs (`body`). Both are required in each section. At most 20.                                                   |
| `faq`          | no       | A "Frequently asked questions" section after the sections, every answer visible, and FAQPage structured data. `q` and `a` are both required. At most 20.        |
| `lastReviewed` | yes      | The date the attorney approved the text, `YYYY-MM-DD`. Shown on the guide and used for its place in the Guides list, its structured data and its sitemap entry. |
| `source`       | yes      | Where the text came from: `proposalId`, `approvedBy` and `approvedAt`, all strings. Never shown on the page or sent to the browser.                             |

`sections` and `faq` may be left out or be empty lists (the CMS can save an optional list as `[]`); either means none.

The text is **plain text**, exactly as in `content/pages/`: no HTML and no markdown. A blank line starts a new paragraph in `intro`, in a section's `body` and in an FAQ answer; other line breaks and repeated spaces become one space. Titles, headings and questions are one line. The site only ever renders it as text.

## What fails the build

`frontend/scripts/generate-guides.mjs` checks every file on each build (and on each pull request) and fails, naming the file and the problem, when a file:

- isn't valid JSON, or isn't a JSON object;
- has a key that isn't listed above, including inside `sections`, `faq` entries and `source`;
- misses a required field, including any of the three in `source`, or has a field of the wrong type;
- isn't in `legal/` or `nfl-agent/` (or is in a folder inside one), or has a slug outside the rule above;
- has a `route` that doesn't match its folder and file name, or that is already a page on the site or another guide;
- has an empty `title`, `description`, `intro`, `heading`, `body`, `q`, `a` or `source` field;
- has more than 20 sections or more than 20 FAQ entries;
- has a `lastReviewed` that isn't a real date written `YYYY-MM-DD` (`2026-02-30` fails, and so does a time);
- contains `[VERIFY` anywhere, in any case: an unfilled fact placeholder must never go live;
- contains `<` followed by a letter, `/` or `!` anywhere: no HTML. A `<` on its own, as in "fees are < 3%", is fine.

The text rules are the same code as `content/pages/` uses (`checkText` in `generate-pages.mjs`).

After rendering, the build also checks that each guide's H1 is its title, that its intro, sections, FAQ questions and answers are in its prerendered HTML, and that its FAQ is in its structured data.

## How guides appear

- **The guide** at `/legal/<slug>` or `/nfl-agent/<slug>`: a link back to its section, the title as the H1, "Last reviewed by Jesse L. Foreman, Esq. on December 21, 2026" (his name links to `/about`), the intro, each section as an H2 with its paragraphs, then the FAQ as `content/pages/` shows one (an H2 "Frequently asked questions", each question an H3, no accordion).
- **The Guides list** on `/legal` and `/nfl-agent`: each of that section's guides, newest `lastReviewed` first, its title linking to it and its description below. The list appears only when the section has at least one guide; otherwise the page is unchanged.
- **Structured data**, in the page's one JSON-LD graph: the guide's WebPage with `lastReviewed`, `dateModified` (both from `lastReviewed`) and `reviewedBy` Jesse; a BreadcrumbList (Home › Legal or The NFL Agent › the guide); and an FAQPage when it has an FAQ, with the text exactly as shown. The page names Jesse as the guide's reviewer, not its author, and so does the data.
- **sitemap.xml** lists every guide, with `lastReviewed` as its `lastmod`.
- **Prerendering**: each guide gets its own `index.html` with all of the above in it, and the section page's own `index.html` includes its Guides list.

## The CMS

`frontend/public/admin/config.yml` has two collections, "Guides: Legal" and "Guides: The NFL Agent", one per folder, with fields matching this format, so Jesse can correct a guide at `/admin/`. Saving opens a pull request, as for blog posts. The CMS can't create or delete guides: new ones come from Barrister Booster, and Decap deletes straight on `main`, which would deploy unreviewed. To remove a guide, delete its file in a pull request.

## How it works

- `generate-guides.mjs` runs before every build and dev server, after `generate-posts.mjs` and `generate-pages.mjs`, and writes `frontend/src/data/guides.generated.json` (not committed), sorted newest `lastReviewed` first.
- `frontend/src/data/seo.ts` loads it (`guides`, `guideForPath`, `guidesForSection`), adds the routes to `prerenderRoutes` and gives each guide its title, description and `lastReviewed`.
- `frontend/src/pages/Guide.tsx` renders a guide; `GuideList` in `frontend/src/components/site/Guides.tsx` renders the list on `Legal.tsx` and `NflAgent.tsx`.
- `frontend/src/lib/structured-data.ts` adds the guide's data; `frontend/vite-plugins/prerender-meta.ts` checks the HTML and writes the sitemap.

## Tests

`cd frontend && npm run test:guides` checks every rule above, then builds the site with the fixtures in `frontend/tests/fixtures/guides/` (not real guides) into a temporary folder and checks the guide pages, the Guides lists, the structured data and the sitemap. It then builds twice more with a broken guide page (`tests/fixtures/broken-guide/`) to check the prerender step fails the build when a guide's H1 or FAQ is missing. Finally it rewrites `guides.generated.json` from the real `content/guides/`.
