import { Link, useParams } from "react-router-dom";
import ReactMarkdown from "react-markdown";
import { ArrowLink, Eyebrow, ImageSlot } from "@/components/site/ui";
import { categoryAccent } from "@/lib/art-tokens";
import NewsletterForm from "@/components/site/NewsletterForm";
import PostDate from "@/components/site/PostDate";
import { person, posts } from "@/data/site";
import NotFound from "./NotFound";
import { splitFirstParagraph } from "@/components/site/PageContent";
import { contentForPath } from "@/data/seo";

/**
 * The CMS preview pane hand-mirrors this component's markup and class lists in
 * `frontend/public/admin/index.html` — that page is static and cannot import
 * from this bundle. Restyling here without updating it there leaves authors
 * previewing a design the live site no longer uses. Nothing fails; the preview
 * just quietly stops telling the truth.
 *
 * If this starts costing real time, the fix is making admin a Vite entry point
 * so the preview can import this component directly.
 */
const BlogPost = () => {
  const { slug } = useParams();
  const index = posts.findIndex((p) => p.slug === slug);

  // Unknown slug reuses the site's 404 rather than inventing a second one.
  if (index === -1) return <NotFound />;

  const post = posts[index];
  // posts is sorted newest first, so the next entry is the older one.
  const older = posts[index + 1];
  const newer = posts[index - 1];
  // An approved "intro" in content/pages/blog/<slug>.json replaces the first
  // paragraph. It is plain text, so it is rendered as text, not as markdown.
  const intro = contentForPath(`/blog/${post.slug}`)?.intro;
  const split = intro ? splitFirstParagraph(post.body) : null;

  return (
    <>
      <section className="on-dark bg-charcoal-800 py-16 md:py-20">
        <div className="site-container max-w-[760px]">
          <Eyebrow tone="dark" className="mb-[18px]">
            {post.category}
          </Eyebrow>
          <h1 className="m-0 mb-[18px] text-balance font-display text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] text-white md:text-[40px] lg:text-[44px]">
            {post.title}
          </h1>
          <p className="m-0 mb-7 text-base font-light leading-[1.65] text-white/[0.72]">
            {post.excerpt}
          </p>
          {post.byline && (
            <p className="m-0 mb-[10px] text-[13px] leading-none text-white/[0.72]">
              {post.byline === "written" ? "By " : "Reviewed by "}
              <Link
                to="/about"
                rel={post.byline === "written" ? "author" : undefined}
                className="font-semibold text-white transition-colors hover:text-champagne"
              >
                {person.name}, {person.suffix}
              </Link>
            </p>
          )}
          <p className="m-0 text-[11.5px] leading-none text-white/55">
            <PostDate date={post.date} />
            {post.updated && (
              <>
                {" · Updated "}
                <PostDate date={post.updated} />
              </>
            )}
          </p>
        </div>
      </section>

      <section className="bg-white py-16 md:py-20">
        <div className="site-container max-w-[760px]">
          <ImageSlot
            label="Article image"
            src={post.image}
            alt={post.imageAlt}
            seed={post.slug}
            accent={categoryAccent(post.category)}
            className="mb-10 aspect-[1.91/1]"
          />

          <div
            className="prose max-w-none
              prose-headings:font-display prose-headings:font-semibold
              prose-headings:tracking-[-0.02em] prose-headings:text-charcoal-900
              prose-h2:mb-4 prose-h2:mt-10 prose-h2:text-[22px] prose-h2:leading-[1.25]
              prose-h3:mb-3 prose-h3:mt-8 prose-h3:text-[18px]
              prose-p:text-[15.5px] prose-p:font-light prose-p:leading-[1.8] prose-p:text-grey-body
              prose-a:font-semibold prose-a:text-gold prose-a:no-underline hover:prose-a:text-charcoal-700
              prose-strong:font-semibold prose-strong:text-charcoal-900
              prose-blockquote:border-l prose-blockquote:border-gold
              prose-blockquote:font-display prose-blockquote:text-[17px]
              prose-blockquote:font-light prose-blockquote:not-italic
              prose-blockquote:text-charcoal-700
              prose-li:text-[15.5px] prose-li:font-light prose-li:leading-[1.8]
              prose-li:text-grey-body
              prose-img:w-full"
          >
            {intro ? (
              <>
                {split?.before && <ReactMarkdown>{split.before}</ReactMarkdown>}
                {intro.map((text, i) => (
                  <p key={i}>{text}</p>
                ))}
                <ReactMarkdown>{split ? split.after : post.body}</ReactMarkdown>
              </>
            ) : (
              <ReactMarkdown>{post.body}</ReactMarkdown>
            )}
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-black/[0.12] pt-7">
            {newer ? (
              <Link
                to={`/blog/${newer.slug}`}
                className="text-[12.5px] font-semibold leading-none text-gold transition-colors hover:text-charcoal-700"
              >
                ← {newer.title}
              </Link>
            ) : (
              <span />
            )}
            {older ? (
              <ArrowLink to={`/blog/${older.slug}`} className="text-right">
                {older.title}
              </ArrowLink>
            ) : (
              <span />
            )}
          </div>

          <div className="mt-9">
            <ArrowLink to="/blog">All posts</ArrowLink>
          </div>
        </div>
      </section>

      <section className="bg-champagne-50 py-16 text-center md:py-[76px]">
        <div className="site-container">
          <h2 className="m-0 mb-[14px] font-display text-[30px] font-semibold leading-[1.14] tracking-[-0.025em] text-charcoal-700 md:text-[36px]">
            Stay informed.
          </h2>
          <p className="m-0 mx-auto mb-7 max-w-[460px] text-[15.5px] font-light leading-[1.7] text-grey-dark">
            New posts, delivered when there's something worth saying.
          </p>
          <NewsletterForm tone="light" className="mx-auto max-w-[480px]" />
        </div>
      </section>
    </>
  );
};

export default BlogPost;
