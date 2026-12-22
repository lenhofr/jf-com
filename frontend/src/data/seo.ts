/**
 * Per-page titles, descriptions, and share images.
 *
 * Used twice: at runtime (SiteLayout sets document.title and the meta tags on
 * every navigation, for Google and the browser tab) and at build time (the
 * prerender plugin in vite.config.ts writes an index.html per route with these
 * values and the page's rendered body baked in, for search, AI and link-preview
 * crawlers that never run JavaScript).
 *
 * Keep this module free of image and component imports: vite.config.ts loads it
 * in Node, where those do not resolve.
 */

import generatedPosts from "./posts.generated.json";
import generatedPages from "./pages.generated.json";
import generatedGuides from "./guides.generated.json";

export const SITE_URL = "https://jesseforeman.com";
export const SITE_NAME = "Jesse L. Foreman, Esq.";
export const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`;

export type PageMeta = {
  title: string;
  description: string;
  /** Absolute URL. Defaults to the site-wide share image. */
  image?: string;
  imageAlt?: string;
  /**
   * ISO date Jesse last checked the page for accuracy. Shown on the page. Only
   * ever a date he gives us, never a build, deploy or commit date.
   */
  lastReviewed?: string;
};

const HOME: PageMeta = {
  title: `${SITE_NAME} | NFLPA Certified Contract Advisor & Attorney`,
  description:
    "Attorney and NFLPA Certified Contract Advisor in Northern Kentucky. Legal counsel, NFL representation, entrepreneur advisory, and speaking.",
};

/** Static routes, in sitemap order. */
export const pageMeta: Record<string, PageMeta> = {
  "/": HOME,
  "/about": {
    title: `About | ${SITE_NAME}`,
    description:
      "Helping ambitious people protect what they are building. Over $100 million in NFL contracts negotiated, a JD from the University of Cincinnati, and licensed to practice in Kentucky.",
  },
  "/legal": {
    title: `Legal Counsel | ${SITE_NAME}`,
    description:
      "Personal injury, corporate, and regulatory counsel in Kentucky. Understand the problem, evaluate the risks, and make the next decision count.",
  },
  "/nfl-agent": {
    title: `NFL Agent | ${SITE_NAME}`,
    description:
      "NFLPA Certified Contract Advisor for over a decade. Guiding clients through the most important decisions in their career and after.",
  },
  "/entrepreneur": {
    title: `Entrepreneur Advisory | ${SITE_NAME}`,
    description:
      "Venture vetting, startup formation, and regulatory guidance from a serial entrepreneur. Let's build the future together.",
  },
  "/speaking": {
    title: `Speaking & Media | ${SITE_NAME}`,
    description:
      "Keynotes, panels, and fireside chats on technology, business, NIL, and athlete representation. Featured in Forbes, Yahoo, Nasdaq, and ESPN.",
  },
  "/insights": {
    title: `Insights | ${SITE_NAME}`,
    description:
      "Trusted guidance for consequential decisions. The latest insights in sports, law, business, and technology.",
  },
  "/blog": {
    title: `Blog | ${SITE_NAME}`,
    description:
      "Writing about the business, not the highlights. Everything I publish, in one place.",
  },
  "/contact": {
    title: `Contact | ${SITE_NAME}`,
    description:
      "Tell me what you're working through. Email info@jesseforeman.com or call (859) 880-8801. Every inquiry is read personally.",
  },
};

type GeneratedPost = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  image?: string;
  imageAlt?: string;
  updated?: string;
  byline?: "written" | "reviewed";
};

export const publishedPosts = generatedPosts as GeneratedPost[];

export function postMeta(post: GeneratedPost): PageMeta {
  return {
    title: `${post.title} | ${SITE_NAME}`,
    // Excerpts can run long; previews truncate around 160 characters anyway.
    description: post.excerpt.replace(/\s+/g, " ").trim(),
    image: post.image ? `${SITE_URL}${post.image}` : undefined,
    imageAlt: post.imageAlt,
  };
}

/**
 * Evergreen guides under a practice area, from content/guides/, checked and
 * written by scripts/generate-guides.mjs, newest "lastReviewed" first. The text
 * is plain, paragraphs already split, and must only ever be rendered as text.
 * See docs/guides.md.
 */
export type Guide = {
  route: string;
  /** The section page's route without its slash: "legal" or "nfl-agent". */
  section: GuideSection;
  slug: string;
  title: string;
  description: string;
  intro: string[];
  sections: { heading: string; body: string[] }[];
  faq: { q: string; a: string[] }[];
  /** ISO date the attorney approved the text. */
  lastReviewed: string;
};

export type GuideSection = "legal" | "nfl-agent";

/** The section pages' names, as the site's navigation shows them. */
export const guideSectionNames: Record<GuideSection, string> = {
  legal: "Legal",
  "nfl-agent": "The NFL Agent",
};

export const guides = generatedGuides as Guide[];

/** The guide at a path, if there is one. */
export function guideForPath(pathname: string): Guide | undefined {
  const route = routeFor(pathname);
  return guides.find((g) => g.route === route);
}

/** A section's guides, newest "lastReviewed" first. */
export function guidesForSection(section: GuideSection): Guide[] {
  return guides.filter((g) => g.section === section);
}

/** Every route the build prerenders and lists in sitemap.xml. */
export const prerenderRoutes = [
  ...Object.keys(pageMeta),
  ...guides.map((g) => g.route),
  ...publishedPosts.map((p) => `/blog/${p.slug}`),
];

/** The route for a pathname, ignoring a trailing slash. */
export function routeFor(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

/** The canonical URL for a route. */
export function urlFor(route: string): string {
  return route === "/" ? SITE_URL : `${SITE_URL}${route}`;
}

/**
 * Approved copy from content/pages/, checked and written by
 * scripts/generate-pages.mjs. Paragraphs are already split; the text is plain
 * and must only ever be rendered as text. See docs/page-content.md.
 */
export type PageContent = {
  title?: string;
  description?: string;
  intro?: string[];
  faq?: { q: string; a: string[] }[];
};

const pageContent = generatedPages as Record<string, PageContent>;

/** A page's approved copy, if it has a file in content/pages/. */
export function contentForPath(pathname: string): PageContent | undefined {
  return pageContent[routeFor(pathname)];
}

function baseMeta(path: string): PageMeta {
  if (pageMeta[path]) return pageMeta[path];
  const guide = guides.find((g) => g.route === path);
  if (guide) {
    return {
      title: `${guide.title} | ${SITE_NAME}`,
      description: guide.description,
      lastReviewed: guide.lastReviewed,
    };
  }
  const slug = /^\/blog\/([^/]+)$/.exec(path)?.[1];
  const post = slug && publishedPosts.find((p) => p.slug === slug);
  return post ? postMeta(post) : HOME;
}

/**
 * Meta for any path. Unknown paths get the homepage defaults. A page file's
 * title and description win over the ones above.
 */
export function metaForPath(pathname: string): PageMeta {
  const path = routeFor(pathname);
  const meta = baseMeta(path);
  const content = pageContent[path];
  if (!content?.title && !content?.description) return meta;
  return {
    ...meta,
    ...(content.title && { title: content.title }),
    ...(content.description && { description: content.description }),
  };
}
