import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { Header, Footer, JsonLd } from "../../components";
import { getAllBlogPosts, getBlogPostBySlug, getRelatedPosts, BlogPost } from "../blog-data";
import { ShareButtons } from "./share-buttons";
import { RelatedBlogs } from "./related-blogs";
import { getBlogs, getBlogBySlug } from "../../lib/api";

export const dynamic = "auto";
export const dynamicParams = true;
export const revalidate = 60;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

function normalizeBlogSlug(rawSlug: unknown): string {
  if (typeof rawSlug !== "string") return "";
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {}
  return decoded.trim().replace(/^\/+|\/+$/g, "");
}

export async function generateStaticParams() {
  try {
    const staticPosts = getAllBlogPosts();

    const dbBlogs = await getBlogs();

    const staticSlugs = staticPosts
      .map((post) => normalizeBlogSlug(post.slug))
      .filter(Boolean);

    const apiSlugs = Array.isArray(dbBlogs)
      ? dbBlogs
        .filter(
          (blog: any) =>
            blog.slug &&
            (!blog.status ||
              String(blog.status).toLowerCase() === "published")
        )
        .map((blog: any) => normalizeBlogSlug(blog.slug))
        .filter(Boolean)
      : [];

    const allSlugs = [...new Set([...staticSlugs, ...apiSlugs])];

    console.log("BLOG ROUTES GENERATED:", allSlugs.length);

    return allSlugs.map((slug) => ({ slug }));
  } catch (error) {
    console.error("BLOG ROUTE GENERATION ERROR:", error);

    return getAllBlogPosts()
      .map((post) => normalizeBlogSlug(post.slug))
      .filter(Boolean)
      .map((slug) => ({ slug }));
  }
}

function sanitizeCoverImage(raw?: string): string {
  const val = typeof raw === "string" ? raw.trim() : "";
  if (!val) return "/images/cafe-interior.jpg";
  if (val === "/images/chai.webp") return "/images/herbal-tea.webp";
  if (val === "/images/juice.webp") return "/images/aloe.webp";
  return val;
}

function buildSeoTitle(rawTitle: string): string {
  const clean = rawTitle.trim().replace(/\s+/g, " ");
  if (/teamax/i.test(clean) || clean.length > 50) {
    return clean;
  }
  return `${clean} | TeaMax Café`;
}

function clampMetaDescription(rawDesc: string, maxLen = 160): string {
  const clean = rawDesc.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen - 1);
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > 100 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,;:\-\s]+$/, "")}.`;
}

function normalizeInternalLinksInHtml(html: string): string {
  if (!html) return html;
  return html.replace(
    /href=(["'])((?:https?:\/\/(?:www\.)?teamaxcafe\.in)?\/[^"']*)\1/gi,
    (_match, quote: string, rawHref: string) => {
      const isAbsolute = /^https?:\/\//i.test(rawHref);
      const withoutOrigin = rawHref.replace(/^https?:\/\/(?:www\.)?teamaxcafe\.in/i, "");
      const hashIdx = withoutOrigin.indexOf("#");
      const hash = hashIdx >= 0 ? withoutOrigin.slice(hashIdx) : "";
      const beforeHash = hashIdx >= 0 ? withoutOrigin.slice(0, hashIdx) : withoutOrigin;
      const queryIdx = beforeHash.indexOf("?");
      const query = queryIdx >= 0 ? beforeHash.slice(queryIdx) : "";
      let pathname = queryIdx >= 0 ? beforeHash.slice(0, queryIdx) : beforeHash;

      // Map legacy paths to canonical destinations
      pathname = pathname
        .replace(/^\/home(\/|$)/i, "/")
        .replace(/^\/blog(\/|$)/i, "/post$1")
        .replace(/^\/ourcentres(\/|$)/i, "/locations$1")
        .replace(/^\/stores(\/|$)/i, "/locations$1")
        .replace(/^\/Express(\/|$)/i, "/best-tea-franchise-india$1")
        .replace(/^\/franchise-opportunities(\/|$)/i, "/franchise$1");

      // Convert legacy /locations/stores/?slug=xxx links to /locations/stores/xxx/
      let finalQuery = query;
      if (/^\/locations\/stores\/?$/i.test(pathname) && query) {
        const params = new URLSearchParams(query.replace(/^\?/, ""));
        const storeSlug = (params.get("slug") || params.get("id") || "").trim();
        if (storeSlug) {
          pathname = `/locations/stores/${encodeURIComponent(storeSlug)}/`;
          finalQuery = "";
        }
      }

      // Add trailing slash for non-file routes
      if (pathname && pathname !== "/" && !pathname.endsWith("/") && !/\.\w+$/.test(pathname)) {
        pathname = `${pathname}/`;
      }

      const normalized = `${isAbsolute ? siteUrl : ""}${pathname}${finalQuery}${hash}`;
      return `href=${quote}${normalized}${quote}`;
    }
  );
}

async function getServerRelatedPosts(currentSlug: string, currentCategory: string) {
  try {
    const [dbBlogs, staticPosts] = await Promise.all([
      getBlogs().catch(() => []),
      Promise.resolve(getAllBlogPosts()),
    ]);

    const seen = new Set<string>();
    const allPosts: Array<{
      id: string;
      slug: string;
      title: string;
      category: string;
      readTime: string;
      excerpt: string;
      date: string;
    }> = [];

    if (Array.isArray(dbBlogs)) {
      for (const b of dbBlogs) {
        const s = normalizeBlogSlug(b?.slug);
        if (!s || seen.has(s)) continue;
        if (b?.status && String(b.status).toLowerCase() !== "published") continue;
        seen.add(s);
        const rawDate = b.publishDate || b.createdAt;
        allPosts.push({
          id: String(b.id || s),
          slug: s,
          title: b.title || s,
          category: b.category || "Chai Culture",
          readTime: b.readingTime || "5 min read",
          excerpt: (b.excerpt || "").replace(/<[^>]+>/g, "").trim(),
          date: rawDate
            ? new Date(rawDate).toLocaleDateString("en-IN", { month: "long", year: "numeric" })
            : "Recent",
        });
      }
    }

    for (const p of staticPosts) {
      const s = normalizeBlogSlug(p.slug);
      if (!s || seen.has(s)) continue;
      seen.add(s);
      allPosts.push({
        id: p.id,
        slug: s,
        title: p.title,
        category: p.category,
        readTime: p.readTime,
        excerpt: (p.excerpt || "").replace(/<[^>]+>/g, "").trim(),
        date: p.date,
      });
    }

    if (allPosts.length <= 1) {
      return getRelatedPosts(currentSlug, 3).map((rel) => ({
        id: rel.id,
        slug: normalizeBlogSlug(rel.slug),
        title: rel.title,
        category: rel.category,
        readTime: rel.readTime,
        excerpt: (rel.excerpt || "").replace(/<[^>]+>/g, "").trim(),
        date: rel.date,
      }));
    }

    // Deterministic order by slug so circular neighbor links guarantee every blog has incoming links
    allPosts.sort((a, b) => a.slug.localeCompare(b.slug));
    const idx = allPosts.findIndex((p) => p.slug === currentSlug);
    const chosen: typeof allPosts = [];
    const chosenSlugs = new Set<string>([currentSlug]);

    // 1. Always include next 2 circular neighbors in the sorted blog list (ensures 0 orphan posts)
    const startIdx = idx >= 0 ? idx : 0;
    for (let offset = 1; offset <= allPosts.length && chosen.length < 2; offset++) {
      const candidate = allPosts[(startIdx + offset) % allPosts.length];
      if (candidate && !chosenSlugs.has(candidate.slug)) {
        chosen.push(candidate);
        chosenSlugs.add(candidate.slug);
      }
    }

    // 2. Pick 3rd slot from the same category (walking forward from startIdx), else next neighbor
    const targetCat = (currentCategory || "").toLowerCase().trim();
    for (let offset = 1; offset <= allPosts.length && chosen.length < 3; offset++) {
      const candidate = allPosts[(startIdx + offset) % allPosts.length];
      if (
        candidate &&
        !chosenSlugs.has(candidate.slug) &&
        (candidate.category || "").toLowerCase().trim() === targetCat
      ) {
        chosen.push(candidate);
        chosenSlugs.add(candidate.slug);
      }
    }
    for (let offset = 1; offset <= allPosts.length && chosen.length < 3; offset++) {
      const candidate = allPosts[(startIdx + offset) % allPosts.length];
      if (candidate && !chosenSlugs.has(candidate.slug)) {
        chosen.push(candidate);
        chosenSlugs.add(candidate.slug);
      }
    }

    return chosen.slice(0, 3);
  } catch {
    return getRelatedPosts(currentSlug, 3).map((rel) => ({
      id: rel.id,
      slug: normalizeBlogSlug(rel.slug),
      title: rel.title,
      category: rel.category,
      readTime: rel.readTime,
      excerpt: (rel.excerpt || "").replace(/<[^>]+>/g, "").trim(),
      date: rel.date,
    }));
  }
}

async function resolveBlogPost(rawSlug: string): Promise<BlogPost | null> {
  const slug = normalizeBlogSlug(rawSlug);
  if (!slug) return null;

  const staticPost = getBlogPostBySlug(slug);
  if (staticPost) {
    return {
      ...staticPost,
      coverImage: sanitizeCoverImage(staticPost.coverImage),
    };
  }

  try {
    const apiBlog = await getBlogBySlug(slug);
    if (
      apiBlog &&
      (!apiBlog.status || String(apiBlog.status).toLowerCase() === "published")
    ) {
      const cleanSlug = normalizeBlogSlug(apiBlog.slug) || slug;
      const rawDate = apiBlog.publishDate || apiBlog.createdAt;
      const dateStr = rawDate
        ? new Date(rawDate).toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        })
        : "Recent";

      return {
        id: apiBlog.id,
        slug: cleanSlug,
        title: apiBlog.title,
        subtitle: (apiBlog.excerpt || "").replace(/<[^>]+>/g, "").trim(),
        excerpt: (apiBlog.excerpt || "").replace(/<[^>]+>/g, "").trim(),
        category: (apiBlog.category as any) || "Chai Culture",
        readTime: apiBlog.readingTime || "5 min read",
        date: dateStr,
        isoDate: apiBlog.publishDate || apiBlog.createdAt || new Date().toISOString(),
        author: {
          name: apiBlog.author || "TeaMax Editorial Team",
          role: apiBlog.authorDesignation || "TeaMax Culinary Research",
          avatar: apiBlog.authorAvatar || "/images/cafe-interior.jpg",
        },
        tags: apiBlog.seoKeywords
          ? apiBlog.seoKeywords.split(",").map((s: string) => s.trim())
          : [apiBlog.category || "Chai"],
        coverImage: sanitizeCoverImage(apiBlog.coverImage),
        metaDescription: (apiBlog.metaDescription || apiBlog.excerpt || "").replace(/<[^>]+>/g, "").trim(),
        keywords: apiBlog.seoKeywords
          ? apiBlog.seoKeywords.split(",").map((s: string) => s.trim()).filter(Boolean)
          : ["tea cafe franchise", "TeaMax blog"],
        content: {
          intro: (apiBlog.excerpt || "").replace(/<[^>]+>/g, "").trim(),
          keyTakeaway: "",
          rawHtml: apiBlog.content || "",
          sections: [],
          conclusion: "",
        },
      };
    }
  } catch (_) { }

  return null;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await resolveBlogPost(slug);

  if (!post) {
    return {
      title: "Story Not Found | TeaMax Café",
      description: "The requested article could not be found.",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  const postUrl = `${siteUrl}/post/${encodeURIComponent(post.slug)}/`;
  const seoTitle = buildSeoTitle(post.title);
  const seoDescription = clampMetaDescription(post.metaDescription || post.excerpt);
  const absoluteCover = post.coverImage.startsWith("http")
    ? post.coverImage
    : `${siteUrl}${post.coverImage.startsWith("/") ? "" : "/"}${post.coverImage}`;

  return {
    title: seoTitle,
    description: seoDescription,
    keywords: post.keywords,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    alternates: {
      canonical: postUrl,
    },
    openGraph: {
      title: seoTitle,
      description: seoDescription,
      url: postUrl,
      type: "article",
      publishedTime: post.isoDate,
      authors: [post.author.name],
      tags: post.tags,
      images: [
        {
          url: absoluteCover,
          width: 1200,
          height: 630,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: seoTitle,
      description: seoDescription,
      images: [absoluteCover],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await resolveBlogPost(slug);

  if (!post) {
    notFound();
  }

  const related = await getServerRelatedPosts(post.slug, post.category);
  const postUrl = `${siteUrl}/post/${encodeURIComponent(post.slug)}/`;
  const absoluteCover = post.coverImage.startsWith("http")
    ? post.coverImage
    : `${siteUrl}${post.coverImage.startsWith("/") ? "" : "/"}${post.coverImage}`;

  const schema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": `${postUrl}#article`,
        isPartOf: {
          "@type": "Blog",
          "@id": `${siteUrl}/post/#blog`,
          name: "TeaMax Stories from the Brew",
        },
        headline: post.title,
        description: post.excerpt,
        datePublished: post.isoDate,
        dateModified: post.isoDate,
        mainEntityOfPage: postUrl,
        author: {
          "@type": "Organization",
          name: post.author.name,
          url: `${siteUrl}/`,
        },
        publisher: {
          "@type": "Organization",
          name: "TeaMax Café",
          logo: {
            "@type": "ImageObject",
            url: `${siteUrl}/images/logo4.png`,
          },
        },
        image: absoluteCover,
        keywords: post.keywords.join(", "),
        articleSection: post.category,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: `${siteUrl}/`,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Blog",
            item: `${siteUrl}/post/`,
          },
          {
            "@type": "ListItem",
            position: 3,
            name: post.title,
            item: postUrl,
          },
        ],
      },
    ],
  };

  return (
    <div className="tm-page">
      <Header active="/post" />

      {/* Post Header */}
      <header className="tm-post-header">
        <div className="tm-container">
          {/* Breadcrumbs */}
          <nav aria-label="Breadcrumb" className="tm-breadcrumbs">
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/post/">Blog</Link>
            <span>/</span>
            <span style={{ color: "var(--tm-teal)" }}>{post.category}</span>
          </nav>

          <span className="tm-eyebrow">{post.category}</span>
          <h1 className="tm-post-title">{post.title}</h1>
          <p className="tm-lead" style={{ maxWidth: "800px", marginBottom: "20px" }}>
            {post.subtitle}
          </p>

          <div className="tm-post-meta-row">
            <div className="tm-post-author">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="7" r="4"></circle>
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
              </svg>
              <span>{post.author.name}</span>
            </div>
            <div className="tm-post-author-dot"></div>
            <span>{post.date}</span>
            <div className="tm-post-author-dot"></div>
            <span>{post.readTime}</span>
          </div>
        </div>
      </header>

      {/* Main Post Layout */}
      <main id="top" className="tm-container">
        <div className="tm-post-layout">
          {/* Left Column: Article Body */}
          <article className="tm-post-main">
            <div className="tm-article-body">
              {/* Introduction (only if distinct from rawHtml) */}
              {post.content.intro && !post.content.rawHtml && (
                <p className="tm-lead">{post.content.intro}</p>
              )}

              {/* Key Takeaway Callout (AEO Optimized - only when provided) */}
              {post.content.keyTakeaway ? (
                <div className="tm-callout-box" role="region" aria-label="Key Takeaway">
                  <h4>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10"></circle>
                      <line x1="12" y1="16" x2="12" y2="12"></line>
                      <line x1="12" y1="8" x2="12.01" y2="8"></line>
                    </svg>
                    Key Takeaway for Entrepreneurs &amp; Readers
                  </h4>
                  <p>{post.content.keyTakeaway}</p>
                </div>
              ) : null}

              {/* If article has HTML content from CMS / RichTextEditor */}
              {post.content.rawHtml ? (
                <div
                  className="tm-article-raw-html"
                  dangerouslySetInnerHTML={{ __html: normalizeInternalLinksInHtml(post.content.rawHtml) }}
                />
              ) : (
                /* Article Sections for structured static posts */
                post.content.sections.map((sec) => (
                  <section key={sec.id} id={sec.id}>
                    <h2>{sec.heading}</h2>

                    {sec.body.map((p, idx) => (
                      /<[a-z][\s\S]*>/i.test(p) ? (
                        <div key={idx} dangerouslySetInnerHTML={{ __html: normalizeInternalLinksInHtml(p) }} />
                      ) : (
                        <p key={idx}>{p}</p>
                      )
                    ))}

                    {sec.bulletPoints && sec.bulletPoints.length > 0 && (
                      <ul>
                        {sec.bulletPoints.map((bp, bpIdx) => (
                          <li key={bpIdx}>{bp}</li>
                        ))}
                      </ul>
                    )}

                    {sec.quote && (
                      <blockquote>
                        <p>"{sec.quote}"</p>
                      </blockquote>
                    )}

                    {sec.tableData && (
                      <div className="tm-inv-table-wrap" style={{ margin: "28px 0" }}>
                        <table className="tm-inv-table">
                          <thead>
                            <tr>
                              {sec.tableData.headers.map((th, thIdx) => (
                                <th key={thIdx}>{th}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sec.tableData.rows.map((row, rIdx) => (
                              <tr key={rIdx}>
                                {row.map((cell, cIdx) => (
                                  <td key={cIdx}>
                                    {cIdx === 0 ? <strong>{cell}</strong> : cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ))
              )}

              {/* Conclusion (only when provided) */}
              {post.content.conclusion ? (
                <section id="conclusion">
                  <h2>Conclusion &amp; Next Steps</h2>
                  <p>{post.content.conclusion}</p>
                </section>
              ) : null}

              {/* Tags */}
              {/* <div style={{ marginTop: "40px", paddingTop: "24px", borderTop: "1px solid var(--tm-teal-border)" }}>
                <span style={{ fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.1em", fontWeight: 600, color: "var(--tm-teal-muted)", marginRight: "12px" }}>
                  Topics:
                </span>
                <div style={{ display: "inline-flex", flexWrap: "wrap", gap: "8px" }}>
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      style={{
                        fontSize: "12px",
                        padding: "4px 12px",
                        borderRadius: "9999px",
                        background: "var(--tm-cream-soft)",
                        border: "1px solid var(--tm-teal-border)",
                        color: "var(--tm-teal)",
                      }}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              </div> */}

              {/* Bottom Social Share */}
              <div style={{ marginTop: "32px", padding: "20px 24px", background: "var(--tm-cream-card)", border: "1px solid var(--tm-teal-border)", borderRadius: "16px" }}>
                <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--tm-teal)", display: "block", marginBottom: "8px" }}>
                  Share this story with fellow entrepreneurs &amp; tea lovers:
                </span>
                <ShareButtons title={post.title} slug={post.slug} />
              </div>

              {/* Franchise Bottom CTA */}
              <aside className="tm-post-cta-banner">
                <div>
                  <span className="tm-eyebrow tm-eyebrow-light">TeaMax Franchise Opportunity</span>
                  <h3>Start Your Own TeaMax Café Franchise</h3>
                  <p>
                    Join our rapidly growing family of 250+ outlets across 6 states. Turnkey setup, 3-in-1 hybrid revenue model, and investment starting from ₹3.5 Lakhs.
                  </p>
                </div>
                <Link
                  href="/cafe-franchise-india/#apply"
                  className="tm-btn tm-btn-yellow"
                  style={{ flexShrink: 0 }}
                >
                  Explore Franchise
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h14"></path>
                    <path d="m12 5 7 7-7 7"></path>
                  </svg>
                </Link>
              </aside>
            </div>
          </article>

          {/* Right Column: Sticky Sidebar */}
          <aside className="tm-post-sidebar">
            {/* Table of Contents (only for structured multi-section posts) */}
            {post.content.sections && post.content.sections.length > 0 && (
              <div className="tm-sidebar-widget">
                <h3 className="tm-sidebar-title">Table of Contents</h3>
                <nav aria-label="Table of contents">
                  <ul className="tm-toc-list">
                    {post.content.sections.map((sec) => (
                      <li key={sec.id}>
                        <a href={`#${sec.id}`} className="tm-toc-link">
                          {sec.heading}
                        </a>
                      </li>
                    ))}
                    {post.content.conclusion && (
                      <li>
                        <a href="#conclusion" className="tm-toc-link">
                          Conclusion &amp; Next Steps
                        </a>
                      </li>
                    )}
                  </ul>
                </nav>
              </div>
            )}

            {/* Author / Editorial Desk Card */}
            <div className="tm-sidebar-widget">
              <h3 className="tm-sidebar-title">About the Author</h3>
              <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
                <div
                  style={{
                    width: "44px",
                    height: "44px",
                    borderRadius: "50%",
                    backgroundColor: "var(--tm-teal)",
                    color: "var(--tm-yellow)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: "var(--tm-font-serif)",
                    fontSize: "18px",
                    fontWeight: 600,
                  }}
                >
                  TM
                </div>
                <div>
                  <strong style={{ display: "block", fontSize: "14px", color: "var(--tm-teal)" }}>
                    {post.author.name}
                  </strong>
                  <span style={{ fontSize: "12px", color: "var(--tm-teal-muted)" }}>
                    {post.author.role}
                  </span>
                </div>
              </div>
              <p style={{ fontSize: "12.5px", color: "var(--tm-teal-muted)", lineHeight: 1.5, margin: 0 }}>
                TeaMax Editorial brings decades of collective experience in Indian F&amp;B retail, supply chains, and franchise development.
              </p>
            </div>

            {/* Fast Franchise Quick Link */}
            <div
              className="tm-sidebar-widget"
              style={{
                background: "var(--tm-teal)",
                color: "var(--tm-cream)",
                borderColor: "rgba(255, 237, 130, 0.3)",
              }}
            >
              <span
                style={{
                  fontSize: "10.5px",
                  fontWeight: 600,
                  textTransform: "uppercase",
                  letterSpacing: "0.15em",
                  color: "var(--tm-yellow)",
                }}
              >
                Franchise 2026
              </span>
              <h4
                style={{
                  fontFamily: "var(--tm-font-serif)",
                  fontSize: "18px",
                  color: "var(--tm-cream)",
                  margin: "8px 0 10px 0",
                  lineHeight: 1.25,
                }}
              >
                Own a High-ROI TeaMax Café
              </h4>
              <p
                style={{
                  fontSize: "12px",
                  color: "rgba(255, 248, 238, 0.8)",
                  lineHeight: 1.5,
                  marginBottom: "16px",
                }}
              >
                Low capex starting ₹3.5L. Transparent pricing, zero hidden fees, and end-to-end launch support.
              </p>
              <Link
                href="/cafe-franchise-india/#apply"
                className="tm-btn tm-btn-yellow tm-btn-sm"
                style={{ width: "100%" }}
              >
                View Franchise Models
              </Link>
            </div>
          </aside>
        </div>

        {/* Related Posts Section */}
        <RelatedBlogs
          currentSlug={post.slug}
          currentCategory={post.category}
          initialRelated={related}
        />
      </main>

      <Footer />
      <JsonLd data={schema} />
    </div>
  );
}
