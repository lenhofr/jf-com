# Change: Tell search engines and AI assistants who Jesse is

## Why
The pages now have their text in the HTML, but nothing machine-readable says who
Jesse is, who wrote a post, or when. The SEO/AI audit scores the homepage
32.5/100, with 0 for generative AI.

## What Changes
- Every page carries one JSON-LD graph: Person, WebSite and WebPage, plus
  BlogPosting on posts and FAQPage on the three FAQ pages.
- FAQ questions are `<h3>` headings. They look and work the same.
- Posts gain two optional fields, in the front matter and the CMS: `byline`
  (written or reviewed) and `updated`. Neither has a default.
- Pages can show a "Last reviewed" date from `seo.ts`.
- Post dates are `<time>` elements.
- The build fails if the JSON-LD doesn't parse or an FAQ in it isn't on the page.
- The CMS preview uses the live site's current colours again, so the byline and
  title are readable in it.

Only facts in visible copy, or confirmed by Jesse, are published. His answers on
bar admission, profiles, the business name and address, post authorship and
review dates are still open, so nothing depending on them is published yet.

## Impact
- Affected specs: `structured-data` (new)
- Affected code: `frontend/src/lib/structured-data.ts` (new),
  `frontend/src/components/site/PostDate.tsx` (new), `SiteLayout`, `FaqList`,
  `BlogPost`, `site.ts`, `seo.ts`, `prerender-meta.ts`, `generate-posts.mjs`, and
  the Decap config and preview
- No new dependencies or infrastructure changes

## Non-Goals
- Changing copy, page titles or descriptions
- Ratings, awards, or review markup for the testimonials
- LegalService markup, until the business is confirmed
