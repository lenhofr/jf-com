/**
 * Reads the guides in content/guides/ and writes
 * frontend/src/data/guides.generated.json for the site to import.
 *
 * A guide is an evergreen page under a practice area: /legal/<slug> comes from
 * content/guides/legal/<slug>.json and /nfl-agent/<slug> from
 * content/guides/nfl-agent/<slug>.json. Barrister Booster's review portal
 * writes them: an attorney approves the exact text there, and the portal opens
 * a pull request that adds one file here. The contract is in docs/guides.md;
 * Barrister Booster's code depends on it, so don't rename anything.
 *
 * Like generate-pages.mjs, whose text rules this shares, this is the only check
 * the files get, and anything wrong fails the build, naming the file. It runs
 * after generate-posts (see package.json), because blog post routes come from
 * its output and a guide's route must not clash with one.
 *
 * GUIDE_CONTENT_DIR points it at another folder. Only the tests use that.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  checkKeys,
  checkText,
  isObject,
  listJsonFiles,
  paragraphs,
  readPostRoutes,
  readStaticRoutes,
} from "./generate-pages.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const contentDir = process.env.GUIDE_CONTENT_DIR
  ? path.resolve(process.env.GUIDE_CONTENT_DIR)
  : path.join(repoRoot, "content/guides");
const outPath = path.join(repoRoot, "frontend/src/data/guides.generated.json");

/** The practice areas that take guides: the folder name is the section page's route. */
export const SECTIONS = ["legal", "nfl-agent"];

const KEYS = [
  "route",
  "title",
  "description",
  "intro",
  "sections",
  "faq",
  "lastReviewed",
  "source",
];
const REQUIRED = ["route", "title", "description", "intro", "lastReviewed", "source"];
const SECTION_KEYS = ["heading", "body"];
const FAQ_KEYS = ["q", "a"];
const SOURCE_KEYS = ["proposalId", "approvedBy", "approvedAt"];
const MAX_ITEMS = 20;
const SLUG = /^[a-z0-9-]{1,80}$/;

const rel = (p) => path.relative(repoRoot, p);

const fail = (message) => {
  console.error(`\n✖ generate-guides: ${message}\n`);
  process.exit(1);
};

/** A real calendar date written YYYY-MM-DD, so "2026-02-30" fails. */
function isRealDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** One line: whitespace runs, line breaks included, become one space. */
const line = (text) => text.replace(/\s+/g, " ").trim();

/**
 * Checks a list of objects whose fields are all required, non-empty strings
 * ("sections" and "faq"). An empty list is allowed and means none: the CMS
 * may save an optional list that way.
 */
function checkList(data, name, keys, file, say, errors) {
  const value = data[name];
  if (value === undefined) return;
  const shape = `{ ${keys.map((k) => `"${k}": "…"`).join(", ")} }`;
  if (!Array.isArray(value)) {
    say(`"${name}" must be a list of ${shape}.`);
    return;
  }
  if (value.length > MAX_ITEMS) {
    say(`"${name}" has ${value.length} entries; the most allowed is ${MAX_ITEMS}.`);
  }
  value.forEach((entry, i) => {
    if (!isObject(entry)) {
      say(`${name}[${i}] must be ${shape}.`);
      return;
    }
    checkKeys(entry, keys, `${file}: ${name}[${i}] `, errors);
    for (const key of keys) {
      if (typeof entry[key] !== "string") say(`${name}[${i}].${key} must be a string.`);
      else if (entry[key].trim() === "") say(`${name}[${i}].${key} is empty.`);
    }
  });
}

/**
 * Checks one guide file. `file` is its path inside content/guides/, like
 * "legal/uninsured-driver.json"; `routes` are the site's other routes.
 * Returns the guide's entry for the generated file, or only errors.
 */
export function readGuide(file, raw, routes) {
  const errors = [];
  const say = (message) => errors.push(`${file}: ${message}`);

  const place = /^([^/]+)\/([^/]+)\.json$/.exec(file);
  if (!place || !SECTIONS.includes(place[1])) {
    say(
      `is in the wrong place. A guide goes in ${SECTIONS.map((s) => `${s}/<slug>.json`).join(" or ")}.`,
    );
    return { errors };
  }
  const [, section, slug] = place;
  if (!SLUG.test(slug)) {
    say(
      `"${slug}" isn't a valid slug: use lower-case letters, digits and hyphens, at most 80 characters.`,
    );
  }
  const expectedRoute = `/${section}/${slug}`;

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
  for (const key of REQUIRED) {
    if (data[key] === undefined) say(`"${key}" is required.`);
  }

  if (data.route !== undefined) {
    if (typeof data.route !== "string") {
      say(`"route" must be a string, like "${expectedRoute}".`);
    } else if (data.route !== expectedRoute) {
      say(`"route" is "${data.route}", but this file's route is "${expectedRoute}".`);
    } else if (routes.includes(data.route)) {
      say(`"route" is "${data.route}", which is already a page on the site.`);
    }
  }

  for (const field of ["title", "description", "intro"]) {
    if (data[field] === undefined) continue;
    if (typeof data[field] !== "string") say(`"${field}" must be a string.`);
    else if (data[field].trim() === "") say(`"${field}" is empty.`);
  }

  checkList(data, "sections", SECTION_KEYS, file, say, errors);
  checkList(data, "faq", FAQ_KEYS, file, say, errors);

  if (data.lastReviewed !== undefined) {
    if (typeof data.lastReviewed !== "string" || !isRealDate(data.lastReviewed)) {
      say(
        `"lastReviewed" is ${JSON.stringify(data.lastReviewed)}; it must be a real date written YYYY-MM-DD, like "2026-12-21".`,
      );
    }
  }

  if (data.source !== undefined) {
    if (!isObject(data.source)) {
      say(`"source" must be an object with ${SOURCE_KEYS.join(", ")}.`);
    } else {
      checkKeys(data.source, SOURCE_KEYS, `${file}: source `, errors);
      for (const key of SOURCE_KEYS) {
        const value = data.source[key];
        if (typeof value !== "string") say(`source.${key} is required and must be a string.`);
        else if (value.trim() === "") say(`source.${key} is empty.`);
      }
    }
  }

  checkText(data, say);

  if (errors.length > 0) return { errors };

  // Only what the site renders. "source" is provenance for the pull request
  // and never reaches the page.
  const guide = {
    route: data.route,
    section,
    slug,
    title: line(data.title),
    description: line(data.description),
    intro: paragraphs(data.intro),
    sections: (data.sections ?? []).map(({ heading, body }) => ({
      heading: line(heading),
      body: paragraphs(body),
    })),
    faq: (data.faq ?? []).map(({ q, a }) => ({ q: line(q), a: paragraphs(a) })),
    lastReviewed: data.lastReviewed,
  };
  return { guide, errors };
}

/** Newest "lastReviewed" first; the route breaks ties so the order is stable. */
export function sortGuides(guides) {
  return [...guides].sort(
    (a, b) => b.lastReviewed.localeCompare(a.lastReviewed) || a.route.localeCompare(b.route),
  );
}

function main() {
  const routes = [...readStaticRoutes(), ...readPostRoutes()];
  const files = fs.existsSync(contentDir) ? listJsonFiles(contentDir) : [];

  const errors = [];
  const guides = [];
  for (const file of files) {
    const result = readGuide(file, fs.readFileSync(path.join(contentDir, file), "utf8"), routes);
    errors.push(...result.errors);
    if (!result.guide) continue;
    // Can't happen on a case-sensitive file system, since the route is the
    // file's path, but two guides on one URL must never both build.
    if (guides.some((g) => g.route === result.guide.route)) {
      errors.push(`${file}: "route" "${result.guide.route}" is already another guide's.`);
      continue;
    }
    guides.push(result.guide);
  }

  if (errors.length > 0) {
    fail(
      `${errors.length} problem(s) in ${rel(contentDir)}:\n\n` +
        errors.map((e) => `  • ${e}`).join("\n"),
    );
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(sortGuides(guides), null, 2)}\n`);
  console.log(
    `generate-guides: ${guides.length === 0 ? "no guides" : `${guides.length} guide(s)`} in ` +
      `${rel(contentDir)}; wrote ${rel(outPath)}.`,
  );
}

// Run as a script; the tests import readGuide instead.
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) main();
