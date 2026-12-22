import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router-dom";
import SiteHeader from "./SiteHeader";
import SiteFooter from "./SiteFooter";
import { guideForPath, metaForPath } from "@/data/seo";
import { applyPageMeta } from "@/lib/page-meta";
import { structuredDataJson } from "@/lib/structured-data";
import PostDate from "./PostDate";
import { PageFaq } from "./PageContent";

const SiteLayout = () => {
  const { pathname } = useLocation();
  const firstLoad = useRef(true);
  // A guide shows its review date at the top, with the reviewer's name.
  const lastReviewed = guideForPath(pathname) ? undefined : metaForPath(pathname).lastReviewed;
  const jsonLd = structuredDataJson(pathname);

  // Each nav item is a full page in this design, so start every one at the top.
  // Not on first load: prerendered pages are readable before this runs, and the
  // visitor may already have scrolled.
  useEffect(() => {
    if (firstLoad.current) firstLoad.current = false;
    else window.scrollTo(0, 0);
    applyPageMeta(metaForPath(pathname), pathname);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-white">
      <SiteHeader />
      <main className="flex-1">
        <Outlet />
        <PageFaq />
        {lastReviewed && (
          <p className="m-0 bg-white py-5 text-center text-[11.5px] leading-none text-grey-muted">
            Last reviewed <PostDate date={lastReviewed} />
          </p>
        )}
      </main>
      <SiteFooter />
      {jsonLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />}
    </div>
  );
};

export default SiteLayout;
