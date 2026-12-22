# tests

`npm run test:pages` checks `content/pages/` handling (see
[docs/page-content.md](../../docs/page-content.md)): every rule in
`scripts/generate-pages.mjs`, and a full build with the files in
`fixtures/pages/` that checks the prerendered HTML. The fixtures are not real
page files and never reach the site: only the test points the build at them.

`npm run test:guides` checks `content/guides/` handling (see
[docs/guides.md](../../docs/guides.md)): every rule in
`scripts/generate-guides.mjs`, a full build with the guides in
`fixtures/guides/` that checks the prerendered HTML, structured data and
sitemap, and two builds with the broken guide pages in `fixtures/broken-guide/`
that must fail. None of these fixtures reach the site.
