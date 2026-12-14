## ADDED Requirements
### Requirement: Structured data on every page
Every page and published post SHALL include exactly one JSON-LD graph in its
prerendered HTML, describing Jesse, the site and that page.

#### Scenario: Direct visit
- **WHEN** a crawler requests a page
- **THEN** its HTML SHALL contain a graph whose page URL, title and description match that page's meta tags

#### Scenario: In-page navigation
- **WHEN** a visitor moves to another page without a reload
- **THEN** the document SHALL contain one graph, for the new page

#### Scenario: Unknown URL
- **WHEN** the 404 page is shown
- **THEN** the document SHALL contain no JSON-LD

### Requirement: Only confirmed facts
Structured data SHALL contain only facts that are in visible site copy or
confirmed by Jesse, and SHALL omit a field when its fact is missing.

#### Scenario: Unconfirmed fact
- **WHEN** Jesse has not confirmed a fact that visible copy does not state
- **THEN** the field SHALL be left out, with no placeholder

### Requirement: FAQ markup matches the page
FAQPage data SHALL be built from the same content the page displays.

#### Scenario: Mismatch
- **WHEN** a question or answer in the JSON-LD is not in the page's main content, or the JSON-LD does not parse
- **THEN** the build SHALL fail and name the route

### Requirement: Deliberate bylines
A post SHALL name Jesse as author or reviewer only when its `byline` field says so.

#### Scenario: No byline chosen
- **WHEN** a post, including an AI draft, has no `byline`
- **THEN** the page and the JSON-LD SHALL name no author or reviewer

#### Scenario: Written or reviewed
- **WHEN** `byline` is `written` or `reviewed`
- **THEN** the page SHALL show "By" or "Reviewed by" with Jesse's name linked to the About page
- **AND THEN** the JSON-LD SHALL name him as the author or the reviewer to match

### Requirement: Real dates only
Updated and last-reviewed dates SHALL be shown and published only when entered
by a person, never taken from a build, deploy or commit.

#### Scenario: No date entered
- **WHEN** a post has no `updated` date or a page has no `lastReviewed` date
- **THEN** neither the page nor the JSON-LD SHALL show one
