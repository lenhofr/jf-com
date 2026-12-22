/**
 * Reads the approved page copy in content/pages/ and writes
 * frontend/src/data/pages.generated.json for the pages to import.
 *
 * These files are written by Barrister Booster's review portal: an attorney
 * approves the exact text there, and the portal opens a pull request that adds
 * or edits one file here. The contract is in docs/page-content.md; Barrister
 * Booster's code depends on it, so don't rename anything.
 *
 * Like generate-posts.mjs, this is the only check the files get, and anything
 * wrong fails the build, naming the file. It runs after generate-posts (see
 * package.json), because blog post routes come from its output.
 *
 * PAGE_CONTENT_DIR points it at another folder. Only the tests use that.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const contentDir = process.env.PAGE_CONTENT_DIR
  ? path.resolve(process.env.PAGE_CONTENT_DIR)
  : path.join(repoRoot, "content/pages");
const seoTsPath = path.join(repoRoot, "frontend/src/data/seo.ts");
const postsPath = path.join(repoRoot, "frontend/src/data/posts.generated.json");
const outPath = path.join(repoRoot, "frontend/src/data/pages.generated.json");

const KEYS = ["route", "title", "description", "intro", "faq", "source"];
const SOURCE_KEYS = ["proposalId", "approvedBy", "approvedAt"];
const FAQ_KEYS = ["q", "a"];
const MAX_FAQ = 20;

const rel = (p) => path.relative(repoRoot, p);

const fail = (message) => {
  console.error(`\n✖ generate-pages: ${message}\n`);
  process.exit(1);
};

/**
 * The static routes are the keys of pageMeta in seo.ts. Read them from there,
 * like generate-posts reads postCategories from site.ts, so there is one list.
 */
export function readStaticRoutes() {
  let source;
  try {
    source = fs.readFileSync(seoTsPath, "utf8");
  } catch {
    fail(`could not read ${rel(seoTsPath)} to load the site's routes.`);
  }
  const block = /export const pageMeta[^=]*=\s*\{([\s\S]*?)\n\};/.exec(source)?.[1];
  const routes = block ? [...block.matchAll(/^ {2}"(\/[^"]*)":/gm)].map((m) => m[1]) : [];
  if (!routes.includes("/")) {
    fail(
      `could not find the routes in 'export const pageMeta' in ${rel(seoTsPath)}. ` +
        `If it was renamed or reformatted, update this script to match.`,
    );
  }
  return routes;
}

/** Published posts only: a draft has no page. */
export function readPostRoutes() {
  try {
    const posts = JSON.parse(fs.readFileSync(postsPath, "utf8"));
    return posts.map((p) => `/blog/${p.slug}`);
  } catch {
    fail(`could not read ${rel(postsPath)}. Run generate-posts first.`);
  }
}

/** "/" is home.json, "/legal" is legal.json, "/blog/x" is blog/x.json. */
export function fileForRoute(route) {
  return route === "/" ? "home.json" : `${route.slice(1)}.json`;
}

export function listJsonFiles(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((e) => e.isFile() && e.name.endsWith(".json"))
    .map((e) =>
      path
        .relative(dir, path.join(e.parentPath ?? e.path, e.name))
        .split(path.sep)
        .join("/"),
    )
    .sort();
}

/** Plain text, with a blank line between paragraphs. Whitespace inside one is collapsed. */
export function paragraphs(text) {
  return text
    .split(/\n[ \t]*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

/** Every string in a value, with where it is, for the text rules. */
export function strings(value, where) {
  if (typeof value === "string") return [[where, value]];
  if (Array.isArray(value)) return value.flatMap((v, i) => strings(v, `${where}[${i}]`));
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([k, v]) => strings(v, where ? `${where}.${k}` : k));
  }
  return [];
}

export function checkKeys(object, allowed, where, errors) {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) {
      errors.push(
        `${where}has the key "${key}", which isn't allowed. Allowed: ${allowed.join(", ")}.`,
      );
    }
  }
}

export const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/**
 * The text rules for every string in a file: no unfilled "[VERIFY" placeholder
 * and no HTML. Checked on the parsed text, so "\u003c" can't get around them.
 * scripts/generate-guides.mjs uses this too.
 */
export function checkText(data, say) {
  for (const [where, text] of strings(data, "")) {
    if (/\[VERIFY/i.test(text)) {
      say(
        `${where} contains "[VERIFY", a fact still waiting to be checked. It must never go live.`,
      );
    }
    const tag = /<[a-zA-Z/!]/.exec(text);
    if (tag) {
      say(
        `${where} contains "${text.slice(tag.index, tag.index + 12)}…". Page text can't contain HTML.`,
      );
    }
  }
}

/** Returns the page's entry for the generated file, or null after recording errors. */
export function readPage(file, raw, routes) {
  const errors = [];
  const say = (message) => errors.push(`${file}: ${message}`);

  let data;
  try {
    data = JSON.parse(raw);
  } catch (err) {
    say(`isn't valid JSON (${err.message}).`);
    return { errors };
  }
  if (!isObject(data)) {
    say("must be a JSON object.");
    return { errors };
  }

  checkKeys(data, KEYS, `${file}: `, errors);

  const { route } = data;
  if (typeof route !== "string" || route === "") {
    say(`"route" is required and must be a string, like "/legal".`);
  } else if (!route.startsWith("/")) {
    say(`"route" is "${route}"; it must start with "/", like "/legal".`);
  } else {
    if (fileForRoute(route) !== file) {
      say(`"route" is "${route}", but that route's file is ${fileForRoute(route)}.`);
    }
    if (!routes.includes(route)) {
      say(`"route" is "${route}", which isn't a page on the site.`);
    }
  }

  for (const field of ["title", "description", "intro"]) {
    if (data[field] === undefined) continue;
    if (typeof data[field] !== "string") say(`"${field}" must be a string.`);
    else if (data[field].trim() === "") say(`"${field}" is empty. Leave it out instead.`);
  }

  if (data.faq !== undefined) {
    if (!Array.isArray(data.faq)) {
      say(`"faq" must be a list of { "q": "…", "a": "…" }.`);
    } else {
      if (data.faq.length === 0) say(`"faq" is empty. Leave it out instead.`);
      if (data.faq.length > MAX_FAQ) {
        say(`"faq" has ${data.faq.length} entries; the most allowed is ${MAX_FAQ}.`);
      }
      data.faq.forEach((entry, i) => {
        if (!isObject(entry)) {
          say(`faq[${i}] must be { "q": "…", "a": "…" }.`);
          return;
        }
        checkKeys(entry, FAQ_KEYS, `${file}: faq[${i}] `, errors);
        for (const key of FAQ_KEYS) {
          if (typeof entry[key] !== "string") say(`faq[${i}].${key} must be a string.`);
          else if (entry[key].trim() === "") say(`faq[${i}].${key} is empty.`);
        }
      });
    }
  }

  if (data.source !== undefined) {
    if (!isObject(data.source)) {
      say(`"source" must be an object with ${SOURCE_KEYS.join(", ")}.`);
    } else {
      checkKeys(data.source, SOURCE_KEYS, `${file}: source `, errors);
      for (const key of SOURCE_KEYS) {
        const value = data.source[key];
        if (value !== undefined && typeof value !== "string")
          say(`source.${key} must be a string.`);
      }
    }
  }

  checkText(data, say);

  if (errors.length > 0) return { errors };

  // Only what the site renders. "source" is provenance for the pull request
  // and never reaches the page.
  const page = {};
  if (data.title !== undefined) page.title = data.title.trim();
  if (data.description !== undefined)
    page.description = data.description.replace(/\s+/g, " ").trim();
  if (data.intro !== undefined) page.intro = paragraphs(data.intro);
  if (data.faq !== undefined) {
    page.faq = data.faq.map(({ q, a }) => ({ q: q.replace(/\s+/g, " ").trim(), a: paragraphs(a) }));
  }
  return { route, page, errors };
}

function main() {
  const routes = [...readStaticRoutes(), ...readPostRoutes()];
  const files = fs.existsSync(contentDir) ? listJsonFiles(contentDir) : [];

  const errors = [];
  const pages = {};
  for (const file of files) {
    const result = readPage(file, fs.readFileSync(path.join(contentDir, file), "utf8"), routes);
    errors.push(...result.errors);
    if (result.page) pages[result.route] = result.page;
  }

  if (errors.length > 0) {
    fail(
      `${errors.length} problem(s) in ${rel(contentDir)}:\n\n` +
        errors.map((e) => `  • ${e}`).join("\n"),
    );
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(pages, null, 2)}\n`);
  const count = Object.keys(pages).length;
  console.log(
    `generate-pages: ${count === 0 ? "no page files" : `${count} page file(s)`} in ` +
      `${rel(contentDir)}; wrote ${rel(outPath)}.`,
  );
}

// Run as a script; the tests import readPage and fileForRoute instead.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
