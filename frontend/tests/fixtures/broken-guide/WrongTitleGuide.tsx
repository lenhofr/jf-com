import { useLocation } from "react-router-dom";
import { FaqSection } from "@/components/site/PageContent";
import { guideForPath } from "@/data/seo";

/** A guide page whose H1 isn't the guide's title. Only the tests build it. */
const WrongTitleGuide = () => {
  const guide = guideForPath(useLocation().pathname)!;
  return (
    <>
      <h1>Not the guide&apos;s title</h1>
      {[...guide.intro, ...guide.sections.flatMap((s) => [s.heading, ...s.body])].map((t, i) => (
        <p key={i}>{t}</p>
      ))}
      <FaqSection faq={guide.faq} />
    </>
  );
};

export default WrongTitleGuide;
