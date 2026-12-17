# tests

`npm run test:pages` checks `content/pages/` handling (see
[docs/page-content.md](../../docs/page-content.md)): every rule in
`scripts/generate-pages.mjs`, and a full build with the files in
`fixtures/pages/` that checks the prerendered HTML. The fixtures are not real
page files and never reach the site: only the test points the build at them.
