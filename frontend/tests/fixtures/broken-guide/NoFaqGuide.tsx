import { useLocation } from "react-router-dom";
import { guideForPath } from "@/data/seo";

/** A guide page that leaves out its FAQ. Only the tests build it. */
const NoFaqGuide = () => {
  const guide = guideForPath(useLocation().pathname)!;
  return (
    <>
      <h1>{guide.title}</h1>
      {[...guide.intro, ...guide.sections.flatMap((s) => [s.heading, ...s.body])].map((t, i) => (
        <p key={i}>{t}</p>
      ))}
    </>
  );
};

export default NoFaqGuide;
