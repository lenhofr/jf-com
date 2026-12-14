# Change: Put each page's text in its HTML at build time

## Why
Every URL on jesseforeman.com is served with an empty `<div id="root"></div>`.
Crawlers that don't run JavaScript, including many AI crawlers, see no text. The
SEO/AI audit scores the homepage 15.6/100, mostly for this reason.

## What Changes
- The production build renders each page and published post to full HTML (header,
  main, footer) and writes it inside `#root` in `dist/<route>/index.html`.
- The browser hydrates that HTML instead of rendering from scratch. `npm run dev`
  still starts from an empty root.
- URLs with no file of their own still get the homepage's file from CloudFront.
  The app detects this, discards the homepage HTML, and shows the 404 page.
- The build fails, naming the route, if a page throws, renders the 404 page, has
  no `<h1>`, has almost no text, or uses a hashed asset missing from the build.
- The page no longer scrolls to the top on first load, only on navigation, since
  visitors can now scroll before the JavaScript arrives.
- The contact and newsletter forms keep anything typed before the JavaScript
  arrives.

## Impact
- Affected specs: `prerendered-pages` (new)
- Affected code: `frontend/vite-plugins/prerender-meta.ts`,
  `frontend/src/main.tsx`, `frontend/src/App.tsx`,
  `frontend/src/entry-server.tsx` (new), `frontend/src/data/seo.ts`, and small
  changes in `SiteLayout`, `SiteFooter`, `NotFound` and the two forms
- No new dependencies, and no infrastructure or workflow changes

## Non-Goals
- Changing copy, design, meta text or structured data
- Returning a real 404 status for unknown URLs (needs a Terraform change)
