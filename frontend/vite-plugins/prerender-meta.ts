import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build, type Plugin, type ResolvedConfig } from "vite";
import {
  DEFAULT_IMAGE,
  contentForPath,
  guideForPath,
  metaForPath,
  prerenderRoutes,
  publishedPosts,
  urlFor,
  type PageMeta,
} from "../src/data/seo";

/**
 * Many crawlers (link previews, AI crawlers, some search engines) read the raw
 * HTML and never run the app, so without this every URL is an empty page that
 * previews as the homepage.
 *
 * After the build, this writes dist/<route>/index.html for each page and blog
 * post, each a copy of dist/index.html with:
 * - that page's title, description, canonical URL and share image in the
 *   <!-- page-meta --> block;
 * - the page's rendered body inside #root, which src/main.tsx hydrates. The
 *   data-route attribute tells main.tsx which page the HTML is.
 *
 * The body comes from a second, server-side Vite build of src/entry-server.tsx,
 * kept out of dist because everything in dist is uploaded. The CloudFront
 * function in infra/terraform/main.tf serves /legal from /legal/index.html.
 * It also writes dist/sitemap.xml from the same route list.
 */

const escape = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function renderMetaTags(meta: PageMeta, route: string) {
  const url = urlFor(route);
  const image = meta.image ?? DEFAULT_IMAGE;
  const tags = [
    `<title>${escape(meta.title)}</title>`,
    `<meta name="description" content="${escape(meta.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="${route.startsWith("/blog/") ? "article" : "website"}" />`,
    `<meta property="og:site_name" content="Jesse L. Foreman, Esq." />`,
    `<meta property="og:title" content="${escape(meta.title)}" />`,
    `<meta property="og:description" content="${escape(meta.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${escape(image)}" />`,
  ];
  // Only the default share image has known dimensions.
  if (!meta.image) {
    tags.push(
      `<meta property="og:image:width" content="1200" />`,
      `<meta property="og:image:height" content="630" />`,
    );
  }
  tags.push(
    `<meta property="og:image:alt" content="${escape(meta.imageAlt ?? "Jesse L. Foreman, Esq. — Attorney & NFLPA Certified Contract Advisor")}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escape(meta.title)}" />`,
    `<meta name="twitter:description" content="${escape(meta.description)}" />`,
    `<meta name="twitter:image" content="${escape(image)}" />`,
  );
  return tags.map((t) => `    ${t}`).join("\n");
}

const BLOCK = /<!-- page-meta -->[\s\S]*?<!-- \/page-meta -->/;
const ROOT = '<div id="root"></div>';

/** Far below any real page; catches one that renders as an empty shell. */
const MIN_MAIN_WORDS = 25;

function countWords(html: string) {
  const text = html.replace(/<[^>]*>/g, " ").replace(/&[#\w]+;/g, "'");
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Is this text in the HTML, escaped the way React escapes text? */
const onPage = (html: string, text: string) => html.includes(escape(text).replace(/'/g, "&#x27;"));

/** Checks the JSON-LD parses and that its FAQ text is really on the page. */
function findJsonLdProblem(body: string, main: string, route: string): string | null {
  const scripts = [...body.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (scripts.length !== 1) return `has ${scripts.length} JSON-LD blocks instead of 1`;
  let graph: {
    "@type": string;
    mainEntity?: { name: string; acceptedAnswer: { text: string } }[];
  }[];
  try {
    graph = JSON.parse(scripts[0][1])["@graph"];
  } catch (err) {
    return `has JSON-LD that does not parse (${err})`;
  }
  if (!Array.isArray(graph)) return "has JSON-LD without an @graph";
  const faq = graph.find((n) => n["@type"] === "FAQPage")?.mainEntity ?? [];
  for (const { name, acceptedAnswer } of faq) {
    // An answer of several paragraphs is shown as one <p> each.
    const answer = acceptedAnswer.text.split("\n\n");
    if (!onPage(main, name) || !answer.every((p) => onPage(main, p))) {
      return `has an FAQ in its JSON-LD that is not on the page: "${name}"`;
    }
  }
  for (const { q } of contentForPath(route)?.faq ?? []) {
    if (!faq.some((f) => f.name === q)) {
      return `has a page file whose FAQ question is missing from its JSON-LD: "${q}"`;
    }
  }
  for (const { q } of guideForPath(route)?.faq ?? []) {
    if (!faq.some((f) => f.name === q)) {
      return `is a guide whose FAQ question is missing from its JSON-LD: "${q}"`;
    }
  }
  return null;
}

/** Checks that a guide's whole text, H1 and FAQ included, is in the rendered HTML. */
function findGuideProblem(main: string, route: string): string | null {
  const guide = guideForPath(route);
  if (!guide) return null;
  const h1 = /<h1[^>]*>[\s\S]*?<\/h1>/.exec(main)?.[0] ?? "";
  if (!onPage(h1, guide.title)) return `is a guide whose title is not its <h1>: "${guide.title}"`;
  const texts = [
    ...guide.intro,
    ...guide.sections.flatMap(({ heading, body }) => [heading, ...body]),
  ];
  for (const text of texts) {
    if (!onPage(main, text)) return `is a guide whose text is not on the page: "${text}"`;
  }
  for (const { q, a } of guide.faq) {
    if (!onPage(main, q)) return `is a guide whose FAQ question is not on the page: "${q}"`;
    for (const text of a) {
      if (!onPage(main, text)) return `is a guide whose FAQ answer is not on the page: "${text}"`;
    }
  }
  return null;
}

/** Checks that a page file's intro and FAQ are in the rendered HTML. */
function findPageContentProblem(main: string, route: string): string | null {
  const content = contentForPath(route);
  if (!content) return null;
  for (const text of content.intro ?? []) {
    if (!onPage(main, text)) return `has a page file whose intro is not on the page: "${text}"`;
  }
  for (const { q, a } of content.faq ?? []) {
    if (!onPage(main, q)) {
      return `has a page file whose FAQ question is not on the page: "${q}"`;
    }
    for (const text of a) {
      if (!onPage(main, text))
        return `has a page file whose FAQ answer is not on the page: "${text}"`;
    }
  }
  return null;
}

/** Returns what is wrong with a rendered page, or null if it is fit to publish. */
function findProblem(body: string, outDir: string, route: string): string | null {
  const main = /<main[\s>][\s\S]*<\/main>/.exec(body)?.[0];
  if (!main) return "has no <main>";
  if (main.includes("data-not-found")) {
    return "renders the NotFound page (is it missing from src/App.tsx?)";
  }
  if (!/<h1[\s>]/.test(main)) return "has no <h1>";
  const words = countWords(main);
  if (words < MIN_MAIN_WORDS) {
    return `has only ${words} words in <main> (minimum ${MIN_MAIN_WORDS})`;
  }
  // The two builds hash assets separately; a mismatch would mean broken images.
  for (const [, url] of body.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
    if (!fs.existsSync(path.join(outDir, url)))
      return `references ${url}, which is not in the build`;
  }
  return (
    findPageContentProblem(main, route) ??
    findGuideProblem(main, route) ??
    findJsonLdProblem(body, main, route)
  );
}

/** Builds src/entry-server.tsx to a temporary folder and loads its render(). */
async function loadRenderer(config: ResolvedConfig): Promise<(route: string) => string> {
  // Inside node_modules so the bundle's imports of react etc. resolve.
  const tempDir = fs.mkdtempSync(path.join(config.root, "node_modules", ".prerender-"));
  try {
    await build({
      root: config.root,
      configFile: config.configFile,
      mode: config.mode,
      logLevel: "error",
      build: {
        ssr: "src/entry-server.tsx",
        outDir: tempDir,
        copyPublicDir: false,
        rollupOptions: { output: { entryFileNames: "entry-server.mjs" } },
      },
    });
    const bundle = pathToFileURL(path.join(tempDir, "entry-server.mjs")).href;
    return (await import(bundle)).render;
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

export function prerenderMeta(): Plugin {
  let config: ResolvedConfig;
  return {
    name: "prerender-meta",
    // Not for the server build that loadRenderer starts, which would recurse.
    apply: (_, env) => env.command === "build" && !env.isSsrBuild,
    configResolved(resolved) {
      config = resolved;
    },
    async closeBundle() {
      const outDir = path.resolve(config.root, config.build.outDir);
      // Read once, before "/" overwrites it with the homepage's content.
      const template = fs.readFileSync(path.join(outDir, "index.html"), "utf8");
      if (!BLOCK.test(template)) {
        throw new Error("prerender-meta: index.html is missing the <!-- page-meta --> block.");
      }
      if (!template.includes(ROOT)) {
        throw new Error(`prerender-meta: index.html is missing ${ROOT}.`);
      }

      const routes = prerenderRoutes;
      const render = await loadRenderer(config);

      for (const route of routes) {
        let body: string;
        try {
          body = render(route);
        } catch (err) {
          throw new Error(`prerender-meta: ${route} threw while rendering: ${err}`, { cause: err });
        }
        const problem = findProblem(body, outDir, route);
        if (problem) throw new Error(`prerender-meta: ${route} ${problem}.`);

        // Replacement functions, because the copy contains dollar signs and
        // String.replace gives some $ sequences in a plain string a meaning.
        const meta = renderMetaTags(metaForPath(route), route);
        const html = template
          .replace(BLOCK, () => `<!-- page-meta -->\n${meta}\n    <!-- /page-meta -->`)
          .replace(ROOT, () => `<div id="root" data-route="${route}">${body}</div>`);
        const file =
          route === "/" ? path.join(outDir, "index.html") : path.join(outDir, route, "index.html");
        fs.mkdirSync(path.dirname(file), { recursive: true });
        fs.writeFileSync(file, html);
      }

      const lastmod = (route: string) => {
        const guide = guideForPath(route);
        if (guide) return guide.lastReviewed;
        const post = publishedPosts.find((p) => `/blog/${p.slug}` === route);
        return (post?.updated ?? post?.date)?.slice(0, 10);
      };
      const sitemap = [
        `<?xml version="1.0" encoding="UTF-8"?>`,
        `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
        ...routes.map((r) => {
          const mod = lastmod(r);
          return `  <url><loc>${urlFor(r)}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ""}</url>`;
        }),
        `</urlset>`,
        "",
      ].join("\n");
      fs.writeFileSync(path.join(outDir, "sitemap.xml"), sitemap);
    },
  };
}
