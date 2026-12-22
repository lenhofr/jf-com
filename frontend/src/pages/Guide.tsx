import { Link, useLocation } from "react-router-dom";
import PostDate from "@/components/site/PostDate";
import { FaqSection } from "@/components/site/PageContent";
import { guideForPath, guideSectionNames } from "@/data/seo";
import { person } from "@/data/site";
import NotFound from "./NotFound";

/**
 * A guide: an evergreen page under a practice area, at /legal/<slug> or
 * /nfl-agent/<slug>, from content/guides/ (see docs/guides.md). The text is
 * approved plain text, so it is only ever rendered as React text, which
 * escapes it: never dangerouslySetInnerHTML or a markdown renderer.
 */
const Guide = () => {
  const { pathname } = useLocation();
  const guide = guideForPath(pathname);
  if (!guide) return <NotFound />;

  const sectionRoute = `/${guide.section}`;
  return (
    <>
      <section className="on-dark bg-charcoal-800 py-16 md:py-20">
        <div className="site-container max-w-[760px]">
          <p className="m-0 mb-[18px] text-[12.5px] font-semibold leading-none">
            <Link to={sectionRoute} className="text-champagne transition-colors hover:text-white">
              ← {guideSectionNames[guide.section]}
            </Link>
          </p>
          <h1 className="m-0 mb-[18px] text-balance font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-white md:text-[40px] lg:text-[44px]">
            {guide.title}
          </h1>
          <p className="m-0 text-[13px] leading-[1.5] text-white/[0.72]">
            {"Last reviewed by "}
            <Link
              to="/about"
              className="font-semibold text-white transition-colors hover:text-champagne"
            >
              {person.name}, {person.suffix}
            </Link>
            {" on "}
            <PostDate date={guide.lastReviewed} full />
          </p>
        </div>
      </section>

      <section className="bg-white py-16 md:py-20">
        <div className="site-container max-w-[760px]">
          {guide.intro.map((text, i) => (
            <p
              key={i}
              className="m-0 mb-5 text-[16px] font-light leading-[1.8] text-grey-dark md:text-[16.5px]"
            >
              {text}
            </p>
          ))}
          {guide.sections.map(({ heading, body }, i) => (
            <div key={i}>
              <h2 className="m-0 mb-4 mt-10 font-display text-[22px] font-semibold leading-[1.25] tracking-[-0.02em] text-charcoal-900">
                {heading}
              </h2>
              {body.map((text, j) => (
                <p
                  key={j}
                  className="m-0 mb-5 text-[15.5px] font-light leading-[1.8] text-grey-body"
                >
                  {text}
                </p>
              ))}
            </div>
          ))}
        </div>
      </section>

      {guide.faq.length > 0 && <FaqSection faq={guide.faq} />}
    </>
  );
};

export default Guide;
