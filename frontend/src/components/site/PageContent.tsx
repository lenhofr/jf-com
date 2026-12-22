import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import { contentForPath } from "@/data/seo";
import { cn } from "@/lib/utils";

/*
 * Approved copy from content/pages/ (see docs/page-content.md). It is plain
 * text, so it is only ever rendered as React text, which escapes it. Never pass
 * it to dangerouslySetInnerHTML or a markdown renderer.
 */

/**
 * A page's opening paragraph. Renders the page's own copy (children) unless its
 * page file sets "intro", in which case each paragraph of that takes the same
 * styling. Paragraphs before the last get a gap below, since the opening
 * paragraphs are styled with no margin or with the margin above the buttons.
 */
export function PageIntro({ className, children }: { className: string; children: ReactNode }) {
  const { pathname } = useLocation();
  const intro = contentForPath(pathname)?.intro;
  if (!intro) return <p className={className}>{children}</p>;
  return (
    <>
      {intro.map((text, i) => (
        <p key={i} className={i < intro.length - 1 ? cn(className, "mb-4") : className}>
          {text}
        </p>
      ))}
    </>
  );
}

/**
 * The page file's FAQ, at the end of the page's main content. Not an accordion:
 * the answers are visible, and in the prerendered HTML for crawlers. The same
 * text goes into the page's FAQPage structured data (src/lib/structured-data.ts).
 */
export function PageFaq() {
  const { pathname } = useLocation();
  const faq = contentForPath(pathname)?.faq;
  if (!faq) return null;
  return <FaqSection faq={faq} />;
}

/**
 * "Frequently asked questions" with every answer visible, for a page file's FAQ
 * and a guide's (src/pages/Guide.tsx). Plain text only.
 */
export function FaqSection({ faq }: { faq: { q: string; a: string[] }[] }) {
  return (
    <section className="border-t border-black/[0.09] bg-white py-16 md:py-[84px]">
      <div className="site-container">
        <h2 className="m-0 mb-10 text-center font-display text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] text-charcoal-700 md:text-[38px]">
          Frequently asked questions
        </h2>
        <div className="mx-auto max-w-[760px]">
          {faq.map(({ q, a }, i) => (
            <div key={i} className="border-b border-black/[0.12] py-[18px]">
              <h3 className="m-0 text-[15px] font-semibold leading-[1.4] text-charcoal-900">{q}</h3>
              {a.map((text, j) => (
                <p key={j} className="m-0 mt-3 text-[13.5px] leading-[1.7] text-grey-body">
                  {text}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Splits a post's markdown around its first paragraph, so a page file's
 * "intro" can take its place. Null when there is no plain paragraph to replace
 * (or a code fence makes the blocks unclear); the intro then goes first.
 */
export function splitFirstParagraph(markdown: string): { before: string; after: string } | null {
  const blocks = markdown.split(/\n[ \t]*\n/);
  const notParagraph = /^(#|>|[-*+]\s|\d+[.)]\s|!\[|```|~~~|<|\||\s{4}|(?:-{3,}|_{3,}|\*{3,})\s*$)/;
  const index = blocks.findIndex((b) => b.trim() !== "" && !notParagraph.test(b));
  if (index === -1) return null;
  const before = blocks.slice(0, index).join("\n\n");
  if ((before.match(/```|~~~/g) ?? []).length % 2 === 1) return null;
  return { before, after: blocks.slice(index + 1).join("\n\n") };
}
