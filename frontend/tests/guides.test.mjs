/**
 * Tests for content/guides/ (docs/guides.md). Run with `npm run test:guides`.
 *
 * The rules are tested by running scripts/generate-guides.mjs on a temporary
 * folder with one bad file in it. The build tests build the whole site with the
 * fixtures in tests/fixtures/guides/ into temporary folders, never dist/: once
 * as the site is, and twice with a broken guide page (tests/fixtures/
 * broken-guide/) to check the prerender step fails. Afterwards
 * src/data/guides.generated.json is rewritten from the real content/guides/.
 */

import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readGuide } from "../scripts/generate-guides.mjs";

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const script = path.join(frontend, "scripts/generate-guides.mjs");
const fixtures = path.join(frontend, "tests/fixtures/guides");

/** Runs the generator on a folder holding these files. */
function generate(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "guides-"));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(
      path.join(dir, name),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  const result = spawnSync(process.execPath, [script], {
    env: { ...process.env, GUIDE_CONTENT_DIR: dir },
    encoding: "utf8",
  });
  fs.rmSync(dir, { recursive: true, force: true });
  return result;
}

/** Puts src/data/guides.generated.json back the way the real content makes it. */
after(() => {
  const env = { ...process.env };
  delete env.GUIDE_CONTENT_DIR;
  execFileSync(process.execPath, [script], { env, stdio: "ignore" });
});

const FILE = "legal/test-guide.json";
const good = {
  route: "/legal/test-guide",
  title: "Test guide",
  description: "A test guide.",
  intro: "An intro.",
  sections: [{ heading: "A heading", body: "A body." }],
  faq: [{ q: "A question?", a: "An answer." }],
  lastReviewed: "2026-12-21",
  source: {
    proposalId: "2026-12-21-new-test-guide",
    approvedBy: "Fixture Approver",
    approvedAt: "2026-12-21T15:04:05.000Z",
  },
};
const without = (key) => Object.fromEntries(Object.entries(good).filter(([k]) => k !== key));
const many = (make) => Array.from({ length: 21 }, (_, i) => make(i));

describe("a bad guide file fails the build, naming the file and the problem", () => {
  const cases = [
    ["invalid JSON", { [FILE]: "{ not json" }, /legal\/test-guide\.json: isn't valid JSON/],
    ["not an object", { [FILE]: "[]" }, /test-guide\.json: must be a JSON object/],
    ["unknown key", { [FILE]: { ...good, body: "x" } }, /test-guide\.json: has the key "body"/],
    [
      "unknown section key",
      { [FILE]: { ...good, sections: [{ heading: "H", body: "B", x: 1 }] } },
      /sections\[0\] has the key "x"/,
    ],
    [
      "unknown FAQ key",
      { [FILE]: { ...good, faq: [{ q: "Q?", a: "A.", x: 1 }] } },
      /faq\[0\] has the key "x"/,
    ],
    [
      "unknown source key",
      { [FILE]: { ...good, source: { ...good.source, by: "x" } } },
      /source has the key "by"/,
    ],
    ...["route", "title", "description", "intro", "lastReviewed", "source"].map((key) => [
      `missing "${key}"`,
      { [FILE]: without(key) },
      new RegExp(`test-guide\\.json: "${key}" is required`),
    ]),
    [
      "missing source field",
      { [FILE]: { ...good, source: { approvedBy: "A", approvedAt: "B" } } },
      /source\.proposalId is required/,
    ],
    ["title not a string", { [FILE]: { ...good, title: 5 } }, /"title" must be a string/],
    ["intro not a string", { [FILE]: { ...good, intro: ["a"] } }, /"intro" must be a string/],
    ["route not a string", { [FILE]: { ...good, route: 1 } }, /"route" must be a string/],
    ["sections not a list", { [FILE]: { ...good, sections: "x" } }, /"sections" must be a list/],
    ["faq not a list", { [FILE]: { ...good, faq: {} } }, /"faq" must be a list/],
    [
      "section not an object",
      { [FILE]: { ...good, sections: ["x"] } },
      /sections\[0\] must be \{ "heading"/,
    ],
    [
      "section body not a string",
      { [FILE]: { ...good, sections: [{ heading: "H", body: ["B"] }] } },
      /sections\[0\]\.body must be a string/,
    ],
    ["source not an object", { [FILE]: { ...good, source: "x" } }, /"source" must be an object/],
    [
      "source field not a string",
      { [FILE]: { ...good, source: { ...good.source, approvedAt: 1 } } },
      /source\.approvedAt is required and must be a string/,
    ],
    [
      "route not matching the file name",
      { "legal/other-guide.json": good },
      /legal\/other-guide\.json: "route" is "\/legal\/test-guide", but this file's route is "\/legal\/other-guide"/,
    ],
    [
      "route not matching the folder",
      { "nfl-agent/test-guide.json": good },
      /"route" is "\/legal\/test-guide", but this file's route is "\/nfl-agent\/test-guide"/,
    ],
    [
      "folder that isn't a section",
      { "blog/test-guide.json": { ...good, route: "/blog/test-guide" } },
      /blog\/test-guide\.json: is in the wrong place\. A guide goes in legal\/<slug>\.json or nfl-agent\/<slug>\.json/,
    ],
    [
      "file outside a section folder",
      { "test-guide.json": good },
      /test-guide\.json: is in the wrong place/,
    ],
    [
      "file in a subfolder",
      { "legal/more/test-guide.json": good },
      /legal\/more\/test-guide\.json: is in the wrong place/,
    ],
    [
      "slug with capitals",
      { "legal/Test-Guide.json": { ...good, route: "/legal/Test-Guide" } },
      /"Test-Guide" isn't a valid slug/,
    ],
    [
      "slug with other characters",
      { "legal/test_guide.json": { ...good, route: "/legal/test_guide" } },
      /"test_guide" isn't a valid slug/,
    ],
    [
      "slug over 80 characters",
      { [`legal/${"a".repeat(81)}.json`]: { ...good, route: `/legal/${"a".repeat(81)}` } },
      /isn't a valid slug: use lower-case letters, digits and hyphens, at most 80 characters/,
    ],
    ["empty title", { [FILE]: { ...good, title: " " } }, /"title" is empty/],
    ["empty intro", { [FILE]: { ...good, intro: "" } }, /"intro" is empty/],
    [
      "empty heading",
      { [FILE]: { ...good, sections: [{ heading: " ", body: "B" }] } },
      /sections\[0\]\.heading is empty/,
    ],
    [
      "empty body",
      { [FILE]: { ...good, sections: [{ heading: "H", body: "\n\n" }] } },
      /sections\[0\]\.body is empty/,
    ],
    ["empty question", { [FILE]: { ...good, faq: [{ q: "", a: "A." }] } }, /faq\[0\]\.q is empty/],
    ["empty answer", { [FILE]: { ...good, faq: [{ q: "Q?", a: " " }] } }, /faq\[0\]\.a is empty/],
    [
      "more than 20 sections",
      { [FILE]: { ...good, sections: many((i) => ({ heading: `H${i}`, body: "B" })) } },
      /"sections" has 21 entries; the most allowed is 20/,
    ],
    [
      "more than 20 FAQ entries",
      { [FILE]: { ...good, faq: many((i) => ({ q: `Q${i}?`, a: "A." })) } },
      /"faq" has 21 entries; the most allowed is 20/,
    ],
    ...[
      ["a date that doesn't exist", "2026-02-30"],
      ["a US-style date", "12/21/2026"],
      ["a date and time", "2026-12-21T15:04:05Z"],
      ["a month only", "2026-12"],
      ["a number", 20261221],
    ].map(([name, value]) => [
      `lastReviewed: ${name}`,
      { [FILE]: { ...good, lastReviewed: value } },
      /"lastReviewed" is .*; it must be a real date written YYYY-MM-DD/,
    ]),
    [
      "[VERIFY in the intro",
      { [FILE]: { ...good, intro: "File within [VERIFY: deadline] days." } },
      /intro contains "\[VERIFY"/,
    ],
    [
      "[verify in a section body",
      { [FILE]: { ...good, sections: [{ heading: "H", body: "It is [verify] true." }] } },
      /sections\[0\]\.body contains "\[VERIFY"/,
    ],
    [
      "[VERIFY in an answer",
      { [FILE]: { ...good, faq: [{ q: "Q?", a: "Yes [VERIFY]." }] } },
      /faq\[0\]\.a contains "\[VERIFY"/,
    ],
    [
      "[VERIFY in the source",
      { [FILE]: { ...good, source: { ...good.source, approvedBy: "[VERIFY]" } } },
      /source\.approvedBy contains "\[VERIFY"/,
    ],
    [
      "HTML tag",
      { [FILE]: { ...good, intro: "Hello <b>there</b>" } },
      /intro contains "<b>there.*can't contain HTML/,
    ],
    [
      "closing tag in a heading",
      { [FILE]: { ...good, sections: [{ heading: "x</h2>", body: "B" }] } },
      /sections\[0\]\.heading contains "<\/h2>/,
    ],
    [
      "comment in a question",
      { [FILE]: { ...good, faq: [{ q: "Q <!-- x -->?", a: "A." }] } },
      /faq\[0\]\.q contains "<!--/,
    ],
    [
      "HTML hidden as \\u003c",
      { [FILE]: JSON.stringify(good).replace('"An intro."', '"\\u003cscript>"') },
      /intro contains "<script>/,
    ],
  ];
  for (const [name, files, message] of cases) {
    test(name, () => {
      const { status, stderr } = generate(files);
      assert.equal(status, 1, `expected a failure, got:\n${stderr}`);
      assert.match(stderr, message);
    });
  }

  test("a route that clashes with an existing page", () => {
    const { errors } = readGuide(FILE, JSON.stringify(good), ["/", "/legal/test-guide"]);
    assert.match(errors.join("\n"), /"\/legal\/test-guide", which is already a page on the site/);
  });

  test("every problem in a file is listed at once", () => {
    const { stderr } = generate({ [FILE]: { ...good, title: 1, description: 2 } });
    assert.match(stderr, /2 problem\(s\)/);
  });
});

describe("good guide files pass", () => {
  test("the example in the contract", () => {
    const { status, stderr } = generate({ [FILE]: good });
    assert.equal(status, 0, stderr);
  });

  test("sections and faq can be left out, or empty lists", () => {
    const { status, stderr } = generate({
      [FILE]: without("sections"),
      "nfl-agent/other.json": { ...good, route: "/nfl-agent/other", sections: [], faq: [] },
    });
    assert.equal(status, 0, stderr);
  });

  test("text that only looks like HTML is allowed, and an 80-character slug", () => {
    const slug = "a".repeat(80);
    const { status, stderr } = generate({
      [`legal/${slug}.json`]: {
        ...good,
        route: `/legal/${slug}`,
        intro: "Fees are < 3% and 2 < 5 <3",
        faq: [{ q: "Is 1 < 2?", a: "Yes." }],
      },
    });
    assert.equal(status, 0, stderr);
  });

  test("no folder at all is fine", () => {
    const result = spawnSync(process.execPath, [script], {
      env: { ...process.env, GUIDE_CONTENT_DIR: path.join(os.tmpdir(), "no-such-folder-guides") },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
  });

  test("only what the page shows reaches the generated data", () => {
    const { guide } = readGuide(FILE, JSON.stringify({ ...good, intro: "One\nline.\n\nTwo." }), []);
    assert.deepEqual(guide.intro, ["One line.", "Two."]);
    assert.equal(guide.source, undefined);
    assert.equal(guide.section, "legal");
  });
});

/** Builds the site into a new temporary folder; returns the spawn result and the folder. */
function build(extraArgs = [], env = {}) {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "guides-build-"));
  const result = spawnSync(
    "npx",
    ["vite", "build", "--outDir", outDir, "--emptyOutDir", "--logLevel", "error", ...extraArgs],
    { cwd: frontend, encoding: "utf8", env: { ...process.env, ...env } },
  );
  return { ...result, outDir };
}

describe("a build with the fixtures", () => {
  execFileSync("npm", ["run", "generate:posts"], { cwd: frontend, stdio: "ignore" });
  execFileSync("npm", ["run", "generate:pages"], { cwd: frontend, stdio: "ignore" });
  execFileSync(process.execPath, [script], {
    env: { ...process.env, GUIDE_CONTENT_DIR: fixtures },
    stdio: "ignore",
  });
  const { status, stderr, outDir } = build();
  after(() => fs.rmSync(outDir, { recursive: true, force: true }));
  assert.equal(status, 0, stderr);

  const page = (route) => fs.readFileSync(path.join(outDir, route, "index.html"), "utf8");
  const main = (html) => /<main[\s>][\s\S]*<\/main>/.exec(html)[0];
  const jsonLd = (html) =>
    JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1])["@graph"];
  const guide = "legal/fixture-legal-guide";

  test("the guide has its title and description, with the site's suffix on the title", () => {
    const html = page(guide);
    const title = "Fixture Legal Guide: what&#x27;s covered &amp; &quot;why&quot;";
    assert.match(
      html,
      /<title>Fixture Legal Guide: what's covered &amp; &quot;why&quot; \| Jesse L\. Foreman, Esq\.<\/title>/,
    );
    assert.match(html, /<meta property="og:title" content="Fixture Legal Guide: what's covered/);
    assert.match(
      html,
      /<meta name="description" content="A test description for the fixture legal guide &amp; nothing else\." \/>/,
    );
    assert.match(
      html,
      /<meta property="og:description" content="A test description for the fixture legal guide &amp; nothing else\." \/>/,
    );
    assert.match(
      html,
      /<link rel="canonical" href="https:\/\/jesseforeman\.com\/legal\/fixture-legal-guide" \/>/,
    );
    assert.match(main(html), new RegExp(`<h1[^>]*>${title}</h1>`));
    assert.match(html, /<div id="root" data-route="\/legal\/fixture-legal-guide">/);
  });

  test("it shows who reviewed it and when, near the top, and links back to its section", () => {
    const text = main(page(guide)).replace(/<!-- -->/g, "");
    assert.match(
      text,
      /Last reviewed by <a[^>]*href="\/about"[^>]*>Jesse L\. Foreman, Esq\.<\/a> on <time dateTime="2026-12-21">December 21, 2026<\/time>/,
    );
    assert.ok(text.indexOf("Last reviewed by") < text.indexOf("Fixture guide intro"));
    assert.match(text, /<a[^>]*href="\/legal"[^>]*>← Legal<\/a>/);
    assert.equal((text.match(/Last reviewed/g) ?? []).length, 1, "only once");
  });

  test("the intro, each section as an H2 with its paragraphs, then the FAQ", () => {
    const html = main(page(guide));
    const order = [
      /<p[^>]*>Fixture guide intro, first paragraph: fees are &lt; 3%\.<\/p><p[^>]*>Fixture guide intro, second paragraph\.<\/p>/,
      /<h2[^>]*>Fixture section one<\/h2><p[^>]*>Fixture section one, first paragraph\.<\/p><p[^>]*>Fixture section one, second paragraph\.<\/p>/,
      /<h2[^>]*>Fixture section two &amp; more<\/h2><p[^>]*>Fixture section two body\.<\/p>/,
      /<h2[^>]*>Frequently asked questions<\/h2>/,
      /<h3[^>]*>Fixture guide question one: what&#x27;s next\?<\/h3><p[^>]*>Fixture guide answer one, first paragraph\.<\/p><p[^>]*>Fixture guide answer one, second paragraph\.<\/p>/,
      /<h3[^>]*>Fixture guide question two\?<\/h3><p[^>]*>Fixture guide answer two\.<\/p>/,
    ];
    let from = 0;
    for (const re of order) {
      const m = re.exec(html.slice(from));
      assert.ok(m, `missing or out of order: ${re}`);
      from += m.index + m[0].length;
    }
    assert.doesNotMatch(html, /<details/);
  });

  test("its structured data: the page, its reviewer and date, breadcrumbs and FAQ", () => {
    const html = page(guide);
    assert.equal(html.match(/application\/ld\+json/g).length, 1);
    const graph = jsonLd(html);
    const url = "https://jesseforeman.com/legal/fixture-legal-guide";
    const webPage = graph.find((n) => n["@type"] === "WebPage");
    assert.equal(webPage.url, url);
    assert.equal(
      webPage.name,
      `Fixture Legal Guide: what's covered & "why" | Jesse L. Foreman, Esq.`,
    );
    assert.equal(webPage.lastReviewed, "2026-12-21");
    assert.equal(webPage.dateModified, "2026-12-21");
    assert.deepEqual(webPage.reviewedBy, { "@id": "https://jesseforeman.com/#person" });
    assert.deepEqual(webPage.breadcrumb, { "@id": `${url}#breadcrumb` });

    const crumbs = graph.find((n) => n["@type"] === "BreadcrumbList");
    assert.equal(crumbs["@id"], `${url}#breadcrumb`);
    assert.deepEqual(
      crumbs.itemListElement.map((c) => [c.position, c.name, c.item]),
      [
        [1, "Home", "https://jesseforeman.com"],
        [2, "Legal", "https://jesseforeman.com/legal"],
        [3, `Fixture Legal Guide: what's covered & "why"`, url],
      ],
    );

    const faq = graph.find((n) => n["@type"] === "FAQPage");
    assert.deepEqual(
      faq.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
      [
        [
          "Fixture guide question one: what's next?",
          "Fixture guide answer one, first paragraph.\n\nFixture guide answer one, second paragraph.",
        ],
        ["Fixture guide question two?", "Fixture guide answer two."],
      ],
    );
  });

  test("an /nfl-agent guide's breadcrumbs go through its section", () => {
    const crumbs = jsonLd(page("nfl-agent/fixture-nfl-guide")).find(
      (n) => n["@type"] === "BreadcrumbList",
    );
    assert.deepEqual(crumbs.itemListElement[1], {
      "@type": "ListItem",
      position: 2,
      name: "The NFL Agent",
      item: "https://jesseforeman.com/nfl-agent",
    });
  });

  test("a guide without an FAQ has no FAQ section and no FAQPage", () => {
    const html = page("legal/fixture-older-guide");
    assert.doesNotMatch(html, /Frequently asked questions/);
    assert.ok(!jsonLd(html).some((n) => n["@type"] === "FAQPage"));
    assert.match(html, /Fixture older guide intro\./);
  });

  test("source is never on the page", () => {
    for (const route of [guide, "legal", "sitemap.xml"]) {
      const file = route.endsWith(".xml") ? route : path.join(route, "index.html");
      const html = fs.readFileSync(path.join(outDir, file), "utf8");
      assert.doesNotMatch(html, /fixture-guide-proposal|Fixture Approver|proposalId|approvedAt/);
    }
  });

  test("each section page lists its guides, newest first, linking to each", () => {
    const legal = main(page("legal"));
    assert.match(legal, /<h2[^>]*>Guides<\/h2>/);
    const newer = legal.indexOf('href="/legal/fixture-legal-guide"');
    const older = legal.indexOf('href="/legal/fixture-older-guide"');
    assert.ok(newer > 0 && older > newer, "newest lastReviewed first");
    assert.match(
      legal,
      /<a[^>]*href="\/legal\/fixture-legal-guide"[^>]*>Fixture Legal Guide: what&#x27;s covered &amp; &quot;why&quot;<\/a><\/h3><p[^>]*>A test description for the fixture legal guide &amp; nothing else\.<\/p>/,
    );
    assert.doesNotMatch(legal, /fixture-nfl-guide/);

    const nfl = main(page("nfl-agent"));
    assert.match(nfl, /<h2[^>]*>Guides<\/h2>/);
    assert.match(
      nfl,
      /<a[^>]*href="\/nfl-agent\/fixture-nfl-guide"[^>]*>Fixture NFL Agent Guide<\/a>/,
    );
    assert.doesNotMatch(nfl, /fixture-legal-guide/);
  });

  test("every guide is in the sitemap, with lastReviewed as lastmod", () => {
    const sitemap = fs.readFileSync(path.join(outDir, "sitemap.xml"), "utf8");
    for (const [route, date] of [
      ["/legal/fixture-legal-guide", "2026-12-21"],
      ["/legal/fixture-older-guide", "2026-11-02"],
      ["/nfl-agent/fixture-nfl-guide", "2026-12-01"],
    ]) {
      assert.match(
        sitemap,
        new RegExp(
          `<url><loc>https://jesseforeman\\.com${route}</loc><lastmod>${date}</lastmod></url>`,
        ),
      );
    }
  });

  test("pages without guides are untouched", () => {
    const html = page("about");
    assert.doesNotMatch(html, /Guides<\/h2>|Fixture/);
  });
});

describe("the prerender step fails the build when a guide page is missing its text", () => {
  const config = "tests/fixtures/broken-guide/vite.config.ts";
  for (const [broken, message] of [
    [
      "title",
      /\/legal\/fixture-legal-guide is a guide whose title is not its <h1>: "Fixture Legal Guide/,
    ],
    [
      "faq",
      /\/legal\/fixture-legal-guide is a guide whose FAQ question is not on the page: "Fixture guide question one/,
    ],
  ]) {
    test(`a guide page with ${broken === "title" ? "the wrong H1" : "no FAQ"}`, () => {
      execFileSync(process.execPath, [script], {
        env: { ...process.env, GUIDE_CONTENT_DIR: fixtures },
        stdio: "ignore",
      });
      const { status, stderr, stdout, outDir } = build(["--config", config], {
        BROKEN_GUIDE: broken,
      });
      fs.rmSync(outDir, { recursive: true, force: true });
      assert.notEqual(status, 0, "the build should fail");
      assert.match(stderr + stdout, message);
    });
  }
});
