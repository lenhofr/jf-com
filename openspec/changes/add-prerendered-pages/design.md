## Context
The site is a Vite and React single-page app on S3 and CloudFront. A build plugin
already wrote one `index.html` per route, with only the meta tags changed. Merging
to `main` deploys to production and there is no staging, so problems must surface
in the pull request build.

## Goals / Non-Goals
- Goals: real text in every page's HTML; one route tree and one route list; a bad
  page fails the pull request
- Non-Goals: a server at runtime, a new framework, infrastructure changes

## Decisions
- **Vite's own SSR build plus `renderToString`.** The existing plugin starts a
  nested server build of `src/entry-server.tsx`, imports it, and renders each
  route. Alternatives: a framework (a large migration for 12 pages) and a headless
  browser in CI (slow, and another thing to break).
- **The caller supplies the router.** `App` holds everything inside it, so
  `BrowserRouter` in the browser and `StaticRouter` in the build share one tree.
- **`data-route` on `#root`.** CloudFront serves the homepage's file for unknown
  URLs, so the HTML has to say which page it is. The app hydrates only on a match,
  ignoring a trailing slash.
- **The server bundle goes in a temporary folder under `node_modules`.** Its
  imports resolve there, and `dist`, all of which is uploaded, stays clean. The
  plugin doesn't apply to server builds, so it can't trigger itself.
- **Forms adopt what is already typed.** The forms are now usable before the
  JavaScript loads, but their React state starts empty, so a filled-in form was
  rejected as blank. Each form copies its fields into state on mount, and again on
  `pageshow`, because Chrome restores fields after Back once the app has mounted.

## Risks / Trade-offs
- A component that reads `window`, the date or anything random while rendering
  breaks the build or hydration. The README says so. The footer year is the one
  such case, and updates itself on load.
- Unknown URLs show the homepage until the JavaScript runs, and always do with
  JavaScript off. The fix is a real 404 from CloudFront, a possible follow-up.

## Migration Plan
Merging deploys it. Roll back by reverting the merge; nothing is stored.
