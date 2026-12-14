## ADDED Requirements
### Requirement: Page text in the served HTML
The production build SHALL write an HTML file for every page in
`frontend/src/data/seo.ts` and every published blog post, containing that page's
full rendered body and its own meta tags.

#### Scenario: Crawler without JavaScript
- **WHEN** a client that does not run JavaScript requests a page
- **THEN** the HTML SHALL contain that page's header, main content and footer
- **AND THEN** its title and canonical URL SHALL be that page's own

#### Scenario: New post published from the CMS
- **WHEN** a post is published and the site is built
- **THEN** the post SHALL be prerendered and listed in the sitemap with no code change

### Requirement: Hydration of prerendered pages
The app SHALL hydrate prerendered HTML only when it belongs to the current URL,
ignoring a trailing slash, and SHALL otherwise render from an empty root.

#### Scenario: Direct visit to a page
- **WHEN** a visitor opens a prerendered page
- **THEN** the app SHALL hydrate the existing HTML without a mismatch

#### Scenario: Form filled in before the app loads
- **WHEN** a visitor types in a form before the app has hydrated
- **THEN** the text SHALL be kept and SHALL be what the form submits

#### Scenario: Unknown URL
- **WHEN** a visitor opens a URL that has no page and receives the homepage's file
- **THEN** the app SHALL discard that HTML and show the 404 page

#### Scenario: Local development
- **WHEN** a developer runs `npm run dev`
- **THEN** the app SHALL render into the empty root

### Requirement: Build fails on a broken page
The build SHALL fail and name the route when a listed page cannot be published as
readable HTML.

#### Scenario: Broken page
- **WHEN** a listed page throws while rendering, renders the 404 page, has no
  `<h1>`, or has almost no text in `<main>`
- **THEN** the build SHALL exit with an error naming the route

#### Scenario: Missing hashed asset
- **WHEN** a rendered page references a file under `/assets/` that is not in the build
- **THEN** the build SHALL exit with an error naming the route and the file

### Requirement: Only site files in the build output
The build SHALL NOT leave server-side bundles in `frontend/dist`.

#### Scenario: Build completes
- **WHEN** the production build finishes
- **THEN** `frontend/dist` SHALL contain only files meant for the public site
