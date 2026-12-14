## 1. Build
- [x] 1.1 Move the router out of `App.tsx`; add `src/entry-server.tsx`
- [x] 1.2 Render each route in `prerender-meta.ts` and write it into `#root` with `data-route`
- [x] 1.3 Fail the build for broken pages, naming the route
- [x] 1.4 Keep one route list in `seo.ts` for pages, posts and the sitemap

## 2. Browser
- [x] 2.1 Hydrate on a route match; otherwise clear `#root` and render
- [x] 2.2 Handle the footer year, text typed before hydration and scroll position

## 3. Verify
- [x] 3.1 Every route: word count, `<h1>`, title, canonical, local assets
- [x] 3.2 Load every route, `/about/` and `/no-such-page` in Chrome, with production and development React, behind a copy of the CloudFront routing
- [x] 3.3 Navigation, mobile menu, form validation, JavaScript off, screenshots against `main`
- [x] 3.4 Trigger each build failure and publish a test post locally
- [x] 3.5 Update the README and `openspec/project.md`
- [ ] 3.6 After deploy: spot-check the live site and re-run the audit
