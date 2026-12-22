import headshot from "@/assets/portrait-headshot.jpg";
import {
  SITE_NAME,
  SITE_URL,
  contentForPath,
  guideForPath,
  guideSectionNames,
  metaForPath,
  prerenderRoutes,
  publishedPosts,
  routeFor,
  urlFor,
} from "@/data/seo";
import {
  contact,
  contactFaqs,
  credentials,
  entrepreneurFaqs,
  nflFaqs,
  person,
  type Faq,
} from "@/data/site";

/**
 * The JSON-LD that tells search engines and AI assistants who Jesse is and what
 * each page is. SiteLayout renders it, so it is in the prerendered HTML and
 * follows navigation.
 *
 * This is a lawyer's site: every fact here must come from visible site copy or
 * from Jesse. Leave out what is missing rather than guessing, and don't add
 * ratings, reviews or awards. The build checks the FAQ text against the page.
 */

const PERSON_ID = `${SITE_URL}/#person`;
const WEBSITE_ID = `${SITE_URL}/#website`;

/** The same arrays the pages pass to FaqList. */
const faqsByRoute: Record<string, Faq[]> = {
  "/contact": contactFaqs,
  "/entrepreneur": entrepreneurFaqs,
  "/nfl-agent": nflFaqs,
};

const personNode = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: person.name,
  honorificSuffix: person.suffix,
  url: SITE_URL,
  image: `${SITE_URL}${headshot}`,
  jobTitle: person.jobTitle,
  email: contact.email,
  telephone: contact.phoneHref.replace("tel:", ""),
  alumniOf: { "@type": "CollegeOrUniversity", name: person.lawSchool },
  hasCredential: credentials.map(({ label, value }) => ({
    "@type": "EducationalOccupationalCredential",
    name: value === person.lawSchool ? `${label}, ${value}` : value,
    credentialCategory: label,
  })),
  ...(person.profiles.length > 0 && { sameAs: person.profiles }),
};

const websiteNode = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  url: SITE_URL,
  name: SITE_NAME,
  about: { "@id": PERSON_ID },
};

/** Returns null for paths that aren't pages, such as the 404. */
export function structuredData(pathname: string) {
  const route = routeFor(pathname);
  if (!prerenderRoutes.includes(route)) return null;

  const url = urlFor(route);
  const meta = metaForPath(route);
  const pageId = `${url}#webpage`;
  const post = publishedPosts.find((p) => route === `/blog/${p.slug}`);
  const guide = guideForPath(route);
  // A page file's FAQ joins the page's own, in the order they appear on the
  // page, in one FAQPage. Answer paragraphs are joined with a blank line.
  const faqs = [
    ...(faqsByRoute[route] ?? []),
    ...(contentForPath(route)?.faq ?? []).map(({ q, a }) => ({ q, a: a.join("\n\n") })),
    ...(guide?.faq ?? []).map(({ q, a }) => ({ q, a: a.join("\n\n") })),
  ];
  const reviewed = meta.lastReviewed || post?.byline === "reviewed";

  const graph: object[] = [
    personNode,
    websiteNode,
    {
      "@type": "WebPage",
      "@id": pageId,
      url,
      name: meta.title,
      description: meta.description,
      isPartOf: { "@id": WEBSITE_ID },
      ...(route === "/about" && { mainEntity: { "@id": PERSON_ID } }),
      ...(meta.lastReviewed && { lastReviewed: meta.lastReviewed }),
      ...(reviewed && { reviewedBy: { "@id": PERSON_ID } }),
      // A guide is kept up to date rather than published once: the date the
      // attorney approved its text is when it last changed. The page names
      // Jesse as its reviewer, not its author, so the data does too.
      ...(guide && {
        dateModified: guide.lastReviewed,
        breadcrumb: { "@id": `${url}#breadcrumb` },
      }),
    },
  ];

  if (guide) {
    const sectionRoute = `/${guide.section}`;
    graph.push({
      "@type": "BreadcrumbList",
      "@id": `${url}#breadcrumb`,
      itemListElement: [
        { name: "Home", item: SITE_URL },
        { name: guideSectionNames[guide.section], item: urlFor(sectionRoute) },
        { name: guide.title, item: url },
      ].map((crumb, i) => ({ "@type": "ListItem", position: i + 1, ...crumb })),
    });
  }

  if (post) {
    graph.push({
      "@type": "BlogPosting",
      "@id": `${url}#article`,
      url,
      headline: post.title,
      description: meta.description,
      ...(meta.image && { image: meta.image }),
      datePublished: post.date,
      ...(post.updated && { dateModified: post.updated }),
      ...(post.byline === "written" && {
        author: { "@type": "Person", "@id": PERSON_ID, name: person.name },
      }),
      mainEntityOfPage: { "@id": pageId },
    });
  }

  if (faqs.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${url}#faq`,
      url,
      isPartOf: { "@id": pageId },
      mainEntity: faqs.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

/** Escapes "<" so no text in the data can close the script tag. */
export function structuredDataJson(pathname: string): string | null {
  const data = structuredData(pathname);
  return data && JSON.stringify(data).replace(/</g, "\\u003c");
}
