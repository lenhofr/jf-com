/**
 * Reads the markdown blog posts in content/blog/ and writes
 * frontend/src/data/posts.generated.json for the React pages to import.
 *
 * Runs automatically via npm's prebuild/predev hooks, so `npm run build`
 * (which is what CI calls) regenerates the JSON without any workflow change.
 *
 * This is the ONLY schema validation blog content gets. Anything invalid is
 * collected and reported here, and the process exits non-zero — a bad post must
 * break the build, never render as a blank or half-broken page.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const contentDir = path.join(repoRoot, "content/blog");
const siteTsPath = path.join(repoRoot, "frontend/src/data/site.ts");
const cmsConfigPath = path.join(repoRoot, "frontend/public/admin/config.yml");
const outPath = path.join(repoRoot, "frontend/src/data/posts.generated.json");

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const BYLINES = ["written", "reviewed"];

/**
 * Two grades of unapproved content, both flagged by an HTML comment at the top
 * of the body, and both warned about on every build.
 *
 * GHOSTWRITTEN: the frontmatter is approved mockup copy and the body was
 * drafted for Jesse rather than by him. It publishes under his byline, so it
 * needs his sign-off even though it reads as finished.
 *
 * PLACEHOLDER POST: the whole entry is invented — title and excerpt included —
 * and nothing in it has been approved by anyone.
 */
const GHOSTWRITTEN_MARKER = "<!-- GHOSTWRITTEN";
const PLACEHOLDER_POST_MARKER = "<!-- PLACEHOLDER POST";

/** Prefix every failure so the reason is obvious in CI log noise. */
const fail = (message) => {
  console.error(`\n✖ generate-posts: ${message}\n`);
  process.exit(1);
};

/**
 * postCategories in site.ts stays the canonical category list, so read it from
 * there instead of keeping a second copy in sync by hand. If the shape of that
 * declaration ever changes, this throws rather than silently accepting anything.
 */
function readCanonicalCategories() {
  let source;
  try {
    source = fs.readFileSync(siteTsPath, "utf8");
  } catch {
    fail(`could not read ${path.relative(repoRoot, siteTsPath)} to load postCategories.`);
  }

  const match = source.match(/export\s+const\s+postCategories\s*=\s*\[([^\]]*)\]\s*as\s+const/);
  if (!match) {
    fail(
      `could not find 'export const postCategories = [...] as const' in ` +
        `${path.relative(repoRoot, siteTsPath)}. It is the canonical category list; ` +
        `if it was renamed or reformatted, update this script to match.`,
    );
  }

  const categories = [...match[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
  if (categories.length === 0) {
    fail(`postCategories in ${path.relative(repoRoot, siteTsPath)} is empty.`);
  }
  return categories;
}

/**
 * Decap's category dropdown is a second copy of the same list, and nothing
 * makes the two agree on their own. Divergence is already caught eventually —
 * a post saved with an unknown category fails validation below — but only
 * after an editor has written it and opened a pull request. Checking here moves
 * that failure to whoever edits the config, which is where it belongs.
 *
 * The admin UI is optional: if config.yml is absent there is nothing to check.
 */
function assertCmsCategoriesMatch(categories) {
  let source;
  try {
    source = fs.readFileSync(cmsConfigPath, "utf8");
  } catch {
    return;
  }

  const match = source.match(/name:\s*["']category["'][\s\S]*?options:\s*\[([^\]]*)\]/);
  if (!match) {
    fail(
      `could not find the category 'options: [...]' list in ` +
        `${path.relative(repoRoot, cmsConfigPath)}. It must stay in sync with ` +
        `postCategories in ${path.relative(repoRoot, siteTsPath)}; if it was ` +
        `reformatted, update this script to match.`,
    );
  }

  const configured = [...match[1].matchAll(/["']([^"']+)["']/g)].map((m) => m[1]);
  const missing = categories.filter((c) => !configured.includes(c));
  const extra = configured.filter((c) => !categories.includes(c));

  if (missing.length || extra.length) {
    const lines = [];
    if (extra.length) {
      lines.push(
        `  offers ${extra.map((c) => `"${c}"`).join(", ")}, which the site does not accept — ` +
          `a post saved with one would fail this build.`,
      );
    }
    if (missing.length) {
      lines.push(
        `  is missing ${missing.map((c) => `"${c}"`).join(", ")}, so it cannot be chosen.`,
      );
    }
    fail(
      `the category list in ${path.relative(repoRoot, cmsConfigPath)} does not match ` +
        `postCategories in ${path.relative(repoRoot, siteTsPath)}.\n` +
        lines.join("\n") +
        `\n\n  site.ts:    ${categories.join(", ")}\n` +
        `  config.yml: ${configured.join(", ")}`,
    );
  }
}

/**
 * YAML parses an unquoted `date: 2026-03-12` into a Date, and Decap writes dates
 * unquoted. Normalise both spellings to a plain ISO day string, in UTC — using
 * local time would shift a first-of-the-month date into the previous month.
 */
function normaliseDate(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  // Tolerate a full ISO timestamp; the site only ever displays month + year.
  const dayPart = trimmed.includes("T") ? trimmed.slice(0, trimmed.indexOf("T")) : trimmed;
  if (!ISO_DATE_RE.test(dayPart)) return null;

  const [year, month, day] = dayPart.split("-").map(Number);
  const asDate = new Date(Date.UTC(year, month - 1, day));
  const roundTrips =
    asDate.getUTCFullYear() === year &&
    asDate.getUTCMonth() === month - 1 &&
    asDate.getUTCDate() === day;
  return roundTrips ? dayPart : null;
}

/** Drop HTML comments, then collapse the blank lines they leave behind. */
function stripHtmlComments(body) {
  return body
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function requireString(data, field, errors, file) {
  const value = data[field];
  if (typeof value !== "string" || value.trim() === "") {
    errors.push(`${file}: '${field}' is required and must be a non-empty string.`);
    return null;
  }
  return value.trim();
}

function readPost(file, categories, errors) {
  const raw = fs.readFileSync(path.join(contentDir, file), "utf8");

  let parsed;
  try {
    parsed = matter(raw);
  } catch (err) {
    errors.push(`${file}: frontmatter is not valid YAML — ${err.message}`);
    return null;
  }

  const { data, content } = parsed;
  if (!data || Object.keys(data).length === 0) {
    errors.push(`${file}: no frontmatter block found (expected a '---' fenced YAML header).`);
    return null;
  }

  const title = requireString(data, "title", errors, file);
  const slug = requireString(data, "slug", errors, file);
  const excerpt = requireString(data, "excerpt", errors, file);

  if (slug && !SLUG_RE.test(slug)) {
    errors.push(
      `${file}: 'slug' must be lowercase letters, digits and single hyphens (got "${slug}").`,
    );
  }

  // Optional. Decap writes the public_folder path, e.g. /images/blog/foo.jpg.
  const image = typeof data.image === "string" ? data.image.trim() : "";
  let imageAlt = typeof data.imageAlt === "string" ? data.imageAlt.trim() : "";

  if (image && !image.startsWith("/")) {
    errors.push(
      `${file}: 'image' must be a site-absolute path starting with "/" ` +
        `(got "${image}"). Decap writes these using public_folder, so /images/blog/... is correct.`,
    );
  }
  // A missing description warns rather than failing. Decap cannot make this
  // field required only when an image is set, so the CMS labels it "optional",
  // and editors reasonably left it blank. Failing here blocked every deploy
  // after such a post merged (twice, 2026-09-30 and 2026-10-01). The post title
  // is a serviceable fallback: these images are banners for the post itself.
  if (image && !imageAlt) {
    imageAlt = title;
    console.warn(
      `⚠ generate-posts: ${file} has an image with no description; using the post title ` +
        `as its alt text. Add an image description in the CMS for a better one.`,
    );
  }
  // Removing an image in the CMS leaves its description behind. Harmless: drop it.
  if (!image && imageAlt) {
    imageAlt = "";
    console.warn(
      `⚠ generate-posts: ${file} has an image description but no image; ignoring the description.`,
    );
  }

  const date = normaliseDate(data.date);
  if (!date) {
    errors.push(
      `${file}: 'date' must be an ISO calendar date, e.g. "2026-03-12" (got ${JSON.stringify(
        data.date,
      )}). Human strings like "March 2026" are formatted at render time, not stored.`,
    );
  }

  const category = typeof data.category === "string" ? data.category.trim() : null;
  if (!category) {
    errors.push(`${file}: 'category' is required and must be a string.`);
  } else if (!categories.includes(category)) {
    errors.push(
      `${file}: 'category' "${category}" is not one of ${categories.join(", ")} ` +
        `(the postCategories list in src/data/site.ts).`,
    );
  }

  // Decap writes an empty string for an optional field that was left blank.
  let updated;
  if (data.updated) {
    updated = normaliseDate(data.updated);
    if (!updated) {
      errors.push(
        `${file}: 'updated' must be an ISO calendar date, e.g. "2026-03-12", or left out ` +
          `(got ${JSON.stringify(data.updated)}).`,
      );
    } else if (date && updated < date) {
      updated = undefined;
      console.warn(
        `⚠ generate-posts: ${file} has an 'updated' date before its publish date; ignoring it.`,
      );
    }
  }

  // A claim about a lawyer's work, so it is only ever what someone chose: no
  // default, and no guess when the value is not recognised.
  const byline = data.byline || undefined;
  if (byline && !BYLINES.includes(byline)) {
    errors.push(
      `${file}: 'byline' must be ${BYLINES.map((b) => `"${b}"`).join(" or ")}, or left out ` +
        `for no byline (got ${JSON.stringify(data.byline)}).`,
    );
  }

  if (data.draft !== undefined && typeof data.draft !== "boolean") {
    errors.push(`${file}: 'draft' must be true or false (got ${JSON.stringify(data.draft)}).`);
  }

  // react-markdown escapes raw HTML rather than dropping it, so an editorial
  // <!-- comment --> would render as literal text on the page. Strip comments
  // here — after noting the placeholder marker, which is one of them.
  const rawBody = content.trim();
  const placeholderBody = rawBody.includes(GHOSTWRITTEN_MARKER);
  const placeholderPost = rawBody.includes(PLACEHOLDER_POST_MARKER);
  const body = stripHtmlComments(rawBody);
  if (body === "") {
    errors.push(`${file}: post body is empty.`);
  }

  const expectedFile = slug ? `${slug}.md` : null;
  if (expectedFile && expectedFile !== file) {
    console.warn(
      `⚠ generate-posts: ${file} declares slug "${slug}" — the URL will be /blog/${slug}, ` +
        `not /blog/${file.replace(/\.md$/, "")}.`,
    );
  }

  if (!title || !slug || !excerpt || !date || !category || body === "") return null;

  return {
    title,
    slug,
    date,
    category,
    excerpt,
    image,
    imageAlt,
    updated,
    byline,
    body,
    placeholderBody,
    placeholderPost,
    draft: data.draft === true,
    file,
  };
}

function main() {
  if (!fs.existsSync(contentDir)) {
    fail(`content directory ${path.relative(repoRoot, contentDir)} does not exist.`);
  }

  const files = fs
    .readdirSync(contentDir)
    .filter((f) => f.endsWith(".md"))
    .sort();

  if (files.length === 0) {
    fail(`no .md files found in ${path.relative(repoRoot, contentDir)}.`);
  }

  const categories = readCanonicalCategories();
  assertCmsCategoriesMatch(categories);
  const errors = [];
  const posts = files.map((file) => readPost(file, categories, errors)).filter(Boolean);

  const seen = new Map();
  for (const post of posts) {
    if (seen.has(post.slug)) {
      errors.push(
        `${post.file}: duplicate slug "${post.slug}", already used by ${seen.get(post.slug)}.`,
      );
    } else {
      seen.set(post.slug, post.file);
    }
  }

  if (errors.length > 0) {
    fail(
      `${errors.length} content error(s) in content/blog:\n\n` +
        errors.map((e) => `  • ${e}`).join("\n"),
    );
  }

  const published = posts
    .filter((post) => !post.draft)
    // Newest first. Slug breaks ties so the output is stable across machines.
    .sort((a, b) =>
      a.date === b.date ? a.slug.localeCompare(b.slug) : b.date.localeCompare(a.date),
    );

  if (published.length === 0) {
    console.warn("⚠ generate-posts: every post is marked draft — the blog will render empty.");
  }

  const wholesalePlaceholders = published.filter((post) => post.placeholderPost);
  if (wholesalePlaceholders.length > 0) {
    console.warn(
      `⚠ generate-posts: ${wholesalePlaceholders.length} post(s) are placeholders end to end — ` +
        `title, excerpt, category and date are invented, not approved copy. Delete or replace ` +
        `before this site is client-facing:\n` +
        wholesalePlaceholders.map((p) => `    - ${p.slug}`).join("\n"),
    );
  }

  const placeholderBodies = published.filter(
    (post) => post.placeholderBody && !post.placeholderPost,
  );
  if (placeholderBodies.length > 0) {
    console.warn(
      `⚠ generate-posts: ${placeholderBodies.length} post(s) have approved frontmatter but a ` +
        `ghostwritten body, published under Jesse's byline without his sign-off:\n` +
        placeholderBodies.map((p) => `    - ${p.slug}`).join("\n"),
    );
  }

  // Only the fields the site renders reach the bundle — draft/file/hasPlaceholder
  // are build-time bookkeeping.
  // Omit image/imageAlt entirely when unset rather than emitting empty strings —
  // ImageSlot switches on src being falsy, and "" would still be falsy but adds
  // noise to every post in the bundle.
  const output = published.map(
    ({ title, slug, date, category, excerpt, image, imageAlt, updated, byline, body }) => ({
      title,
      slug,
      date,
      category,
      excerpt,
      ...(image ? { image, imageAlt } : {}),
      ...(updated ? { updated } : {}),
      ...(byline ? { byline } : {}),
      body,
    }),
  );

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, `${JSON.stringify(output, null, 2)}\n`);

  const skipped = posts.length - published.length;
  console.log(
    `generate-posts: wrote ${published.length} post(s) to ` +
      `${path.relative(repoRoot, outPath)}${skipped > 0 ? ` (${skipped} draft skipped)` : ""}.`,
  );
}

main();
