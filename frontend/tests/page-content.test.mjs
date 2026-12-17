/**
 * Tests for content/pages/ (docs/page-content.md). Run with `npm run test:pages`.
 *
 * The rules are tested by running scripts/generate-pages.mjs on a temporary
 * folder with one bad file in it. The build test builds the whole site with the
 * fixtures in tests/fixtures/pages/ into a temporary folder, never dist/, and
 * then regenerates src/data/pages.generated.json from the real content/pages/.
 */

import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const script = path.join(frontend, "scripts/generate-pages.mjs");
const fixtures = path.join(frontend, "tests/fixtures/pages");

/** Runs the generator on a folder holding these files. */
function generate(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "page-content-"));
  for (const [name, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(
      path.join(dir, name),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  const result = spawnSync(process.execPath, [script], {
    env: { ...process.env, PAGE_CONTENT_DIR: dir },
    encoding: "utf8",
  });
  fs.rmSync(dir, { recursive: true, force: true });
  return result;
}

/** Puts src/data/pages.generated.json back the way the real content makes it. */
after(() => {
  const env = { ...process.env };
  delete env.PAGE_CONTENT_DIR;
  execFileSync(process.execPath, [script], { env, stdio: "ignore" });
});

describe("a bad page file fails the build, naming the file and the problem", () => {
  const legal = { route: "/legal" };
  const cases = [
    ["invalid JSON", { "legal.json": "{ not json" }, /legal\.json: isn't valid JSON/],
    ["not an object", { "legal.json": "[]" }, /legal\.json: must be a JSON object/],
    ["unknown key", { "legal.json": { ...legal, body: "x" } }, /legal\.json: has the key "body"/],
    [
      "unknown FAQ key",
      { "legal.json": { ...legal, faq: [{ q: "Q?", a: "A.", x: 1 }] } },
      /faq\[0\] has the key "x"/,
    ],
    [
      "unknown source key",
      { "legal.json": { ...legal, source: { by: "x" } } },
      /source has the key "by"/,
    ],
    ["missing route", { "legal.json": { title: "T" } }, /"route" is required/],
    ["wrong type", { "legal.json": { ...legal, title: 5 } }, /"title" must be a string/],
    [
      "intro not a string",
      { "legal.json": { ...legal, intro: ["a"] } },
      /"intro" must be a string/,
    ],
    ["faq not a list", { "legal.json": { ...legal, faq: "Q" } }, /"faq" must be a list/],
    [
      "source not an object",
      { "legal.json": { ...legal, source: "x" } },
      /"source" must be an object/,
    ],
    [
      "route not matching the file",
      { "nfl-agent.json": legal },
      /nfl-agent\.json: "route" is "\/legal", but that route's file is legal\.json/,
    ],
    [
      "route the site doesn't have",
      { "careers.json": { route: "/careers" } },
      /"\/careers", which isn't a page on the site/,
    ],
    [
      "blog post that doesn't exist",
      { "blog/no-such-post.json": { route: "/blog/no-such-post" } },
      /isn't a page on the site/,
    ],
    ["route without a slash", { "legal.json": { route: "legal" } }, /must start with "\/"/],
    [
      "empty question",
      { "legal.json": { ...legal, faq: [{ q: " ", a: "A." }] } },
      /faq\[0\]\.q is empty/,
    ],
    [
      "empty answer",
      { "legal.json": { ...legal, faq: [{ q: "Q?", a: "" }] } },
      /faq\[0\]\.a is empty/,
    ],
    [
      "more than 20 FAQ entries",
      {
        "legal.json": {
          ...legal,
          faq: Array.from({ length: 21 }, (_, i) => ({ q: `Q${i}?`, a: "A." })),
        },
      },
      /21 entries; the most allowed is 20/,
    ],
    [
      "[VERIFY placeholder",
      { "legal.json": { ...legal, intro: "File within [VERIFY: deadline] days." } },
      /intro contains "\[VERIFY"/,
    ],
    [
      "[VERIFY in an answer",
      { "legal.json": { ...legal, faq: [{ q: "Q?", a: "Yes [verify]." }] } },
      /faq\[0\]\.a contains "\[VERIFY"/,
    ],
    [
      "HTML tag",
      { "legal.json": { ...legal, intro: "Hello <b>there</b>" } },
      /intro contains "<b>there.*can't contain HTML/,
    ],
    [
      "closing tag",
      { "legal.json": { ...legal, title: "x</title>" } },
      /title contains "<\/title>/,
    ],
    [
      "comment",
      { "legal.json": { ...legal, description: "a <!-- b -->" } },
      /description contains "<!--/,
    ],
    [
      "HTML hidden as \\u003c",
      { "legal.json": `{"route":"/legal","intro":"\\u003cscript>"}` },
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

  test("every problem in a file is listed at once", () => {
    const { stderr } = generate({ "legal.json": { ...legal, title: 1, description: 2 } });
    assert.match(stderr, /2 problem\(s\)/);
  });
});

describe("good page files pass", () => {
  test("text that only looks like HTML is allowed", () => {
    const { status, stderr } = generate({
      "legal.json": {
        ...{ route: "/legal" },
        intro: "Fees are < 3% and 2 < 5 <3",
        faq: [{ q: "Is 1 < 2?", a: "Yes." }],
      },
    });
    assert.equal(status, 0, stderr);
  });

  test("no folder at all is fine", () => {
    const result = spawnSync(process.execPath, [script], {
      env: {
        ...process.env,
        PAGE_CONTENT_DIR: path.join(os.tmpdir(), "no-such-folder-page-content"),
      },
      encoding: "utf8",
    });
    assert.equal(result.status, 0, result.stderr);
  });
});

describe("a build with the fixtures", () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "page-content-build-"));
  after(() => fs.rmSync(outDir, { recursive: true, force: true }));

  execFileSync("npm", ["run", "generate:posts"], { cwd: frontend, stdio: "ignore" });
  execFileSync(process.execPath, [script], {
    env: { ...process.env, PAGE_CONTENT_DIR: fixtures },
    stdio: "ignore",
  });
  execFileSync(
    "npx",
    ["vite", "build", "--outDir", outDir, "--emptyOutDir", "--logLevel", "error"],
    {
      cwd: frontend,
      stdio: "inherit",
    },
  );
  const page = (route) => fs.readFileSync(path.join(outDir, route, "index.html"), "utf8");
  const jsonLd = (html) =>
    JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1])["@graph"];

  test("the title and description win over seo.ts", () => {
    const html = page("legal");
    assert.match(html, /<title>Kentucky Legal Counsel \| Test Fixture<\/title>/);
    assert.match(
      html,
      /<meta property="og:title" content="Kentucky Legal Counsel \| Test Fixture" \/>/,
    );
    assert.match(
      html,
      /<meta name="description" content="A test description for the fixture&#x27;s|A test description for the fixture's legal page &amp; nothing else\./,
    );
    assert.doesNotMatch(html, /Legal Counsel \| Jesse L\. Foreman/);
  });

  test("the intro replaces the opening paragraph, one <p> per paragraph, with its styling", () => {
    const html = page("legal");
    assert.match(
      html,
      /<p class="m-0 max-w-\[560px\] text-\[16px\] font-light leading-\[1\.7\] text-grey-dark md:text-\[16\.5px\] mb-4">Fixture intro, first paragraph: Kentucky&#x27;s courts &amp; &quot;quotes&quot;\.<\/p>/,
    );
    assert.match(
      html,
      /<p class="m-0 mb-\[34px\] max-w-\[560px\][^"]*">Fixture intro, second paragraph\.<\/p>/,
    );
    assert.doesNotMatch(html, /Whether protecting someone/);
    assert.match(html, /Legal guidance matters most/, "the H1 stays");
  });

  test("the FAQ is a visible section with an H2, H3 questions and paragraph answers", () => {
    const html = page("legal");
    assert.match(html, /<h2[^>]*>Frequently asked questions<\/h2>/);
    assert.match(html, /<h3[^>]*>Fixture question one: what&#x27;s covered\?<\/h3>/);
    assert.match(
      html,
      /<p[^>]*>Fixture answer one, first paragraph\.<\/p><p[^>]*>Fixture answer one, second paragraph\.<\/p>/,
    );
    assert.match(html, /<h3[^>]*>Fixture question two\?<\/h3>/);
    assert.doesNotMatch(html.slice(html.indexOf("Frequently asked questions")), /<details/);
    assert.ok(
      html.indexOf("Frequently asked questions") < html.indexOf("</main>"),
      "inside <main>",
    );
  });

  test("the FAQPage structured data matches the page, in the one JSON-LD block", () => {
    const html = page("legal");
    assert.equal(html.match(/application\/ld\+json/g).length, 1);
    const faq = jsonLd(html).find((n) => n["@type"] === "FAQPage");
    assert.deepEqual(
      faq.mainEntity.map((e) => [e.name, e.acceptedAnswer.text]),
      [
        [
          "Fixture question one: what's covered?",
          "Fixture answer one, first paragraph.\n\nFixture answer one, second paragraph.",
        ],
        ["Fixture question two?", "Fixture answer two & more."],
      ],
    );
    const webPage = jsonLd(html).find((n) => n["@type"] === "WebPage");
    assert.equal(webPage.name, "Kentucky Legal Counsel | Test Fixture");
  });

  test("source is never on the page", () => {
    assert.doesNotMatch(page("legal"), /fixture-legal|Fixture Approver|approvedBy|2026-12-18T15/);
  });

  test("on a page that already has an FAQ, there is still one FAQPage, with both", () => {
    const graph = jsonLd(page("nfl-agent"));
    const faqs = graph.filter((n) => n["@type"] === "FAQPage");
    assert.equal(faqs.length, 1);
    const names = faqs[0].mainEntity.map((e) => e.name);
    assert.equal(names[0], "When should a player start talking to agents?");
    assert.equal(names.at(-1), "Fixture question for a page that already has an FAQ?");
  });

  test("a blog post's intro replaces its first paragraph and keeps the rest", () => {
    const html = page("blog/embracing-business-setbacks");
    assert.match(html, /<p>Fixture intro for a blog post, in place of its first paragraph\.<\/p>/);
    assert.doesNotMatch(html, /<strong>Embracing setbacks in business means/);
    assert.match(html, /CanvasRebel Interview<\/a>/);
  });

  test("pages without a file are untouched", () => {
    const html = page("about");
    assert.doesNotMatch(html, /Frequently asked questions|Fixture/);
    assert.match(html, /Someone you can trust advising you/);
  });
});
