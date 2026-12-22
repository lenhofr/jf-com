import { Link } from "react-router-dom";
import { Eyebrow } from "@/components/site/ui";
import { guideSectionNames, guidesForSection, type GuideSection } from "@/data/seo";
import { cn } from "@/lib/utils";

/**
 * A section page's list of its guides (content/guides/<section>/, see
 * docs/guides.md), newest "lastReviewed" first. Renders nothing when the
 * section has none, so the page is exactly as it was without guides.
 */
export function GuideList({ section, className }: { section: GuideSection; className?: string }) {
  const list = guidesForSection(section);
  if (list.length === 0) return null;
  return (
    <section className={cn("bg-white py-16 md:py-[84px]", className)}>
      <div className="site-container">
        <div className="mb-10 text-center">
          <Eyebrow className="mb-[14px]">{guideSectionNames[section]}</Eyebrow>
          <h2 className="m-0 font-display text-[30px] font-semibold leading-[1.12] tracking-[-0.025em] text-charcoal-700 md:text-[38px]">
            Guides
          </h2>
        </div>
        <ul className="m-0 mx-auto grid max-w-[940px] list-none gap-x-8 p-0 md:grid-cols-2">
          {list.map((guide) => (
            <li key={guide.route} className="border-b border-black/[0.12] py-[18px]">
              <h3 className="m-0 mb-2 font-display text-[17px] font-semibold leading-[1.32] tracking-[-0.01em]">
                <Link
                  to={guide.route}
                  className="text-charcoal-900 transition-colors hover:text-gold-dark"
                >
                  {guide.title}
                </Link>
              </h3>
              <p className="m-0 text-[13.5px] leading-[1.7] text-grey-body">{guide.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
