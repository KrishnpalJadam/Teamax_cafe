import type { MetadataRoute } from "next";
import { BLOG_POSTS } from "./post/blog-data";
import { getAtsJobs } from "./careers/careers-data";
import { getBlogs, getCentres, getFranchiseOpportunities } from "./lib/api";

export const revalidate = 60;

function normalizeSitemapSlug(value: unknown): string {
  return typeof value === "string" ? value.trim().replace(/^\/+|\/+$/g, "") : "";
}

// Fixed reference date for core static pages (avoiding assigning dynamic execution date unnecessarily)
const STATIC_LAST_MODIFIED = new Date("2026-11-20T00:00:00.000Z");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

  // 1. Primary Public Static Indexable Pages (strictly genuine, indexable public pages)
  const staticRoutes: [string, number, MetadataRoute.Sitemap[number]["changeFrequency"]][] = [
    ["/", 1.0, "weekly"],
    ["/cafe-franchise-india/", 0.95, "weekly"],
    ["/best-tea-franchise-india/", 0.9, "weekly"],
    ["/franchise/", 0.9, "weekly"],
    ["/menu/", 0.9, "weekly"],
    ["/locations/", 0.85, "weekly"],
    ["/about-us/", 0.85, "monthly"],
    ["/our-team/", 0.75, "monthly"],
    ["/reviews/", 0.85, "weekly"],
    ["/offers/", 0.85, "weekly"],
    ["/post/", 0.85, "weekly"],
    ["/careers/", 0.8, "weekly"],

    ["/privacy-policy/", 0.5, "yearly"],
  ];

  const staticPages = staticRoutes.map(([path, priority, changeFrequency]) => ({
    url: path === "/" ? `${base}/` : `${base}${path}`,
    lastModified: STATIC_LAST_MODIFIED,
    changeFrequency,
    priority,
  }));

  // 2. Genuinely Published Blog Posts from API + Seed Data
  const blogMap = new Map<string, { lastModified: Date }>();

  try {
    const apiBlogs = await getBlogs();
    if (Array.isArray(apiBlogs)) {
      for (const b of apiBlogs) {
        // Exclude drafts, inactive records, and empty slugs
        const cleanSlug = normalizeSitemapSlug(b?.slug);
        if (
          b &&
          cleanSlug.length > 0 &&
          (!b.status || String(b.status).toLowerCase() === "published")
        ) {
          const rawDate = b.updatedAt || b.publishDate || b.createdAt;
          blogMap.set(cleanSlug, {
            lastModified: rawDate ? new Date(rawDate) : STATIC_LAST_MODIFIED,
          });
        }
      }
    }
  } catch (err) {
    console.warn("[sitemap] Failed to fetch blogs from API:", err);
  }

  // Include static seed blog posts if not already populated from DB
  for (const post of BLOG_POSTS) {
    if (post.slug && !blogMap.has(post.slug)) {
      blogMap.set(post.slug, {
        lastModified: post.isoDate ? new Date(post.isoDate) : STATIC_LAST_MODIFIED,
      });
    }
  }

  const blogPages = Array.from(blogMap.entries()).map(([slug, meta]) => ({
    url: `${base}/post/${encodeURIComponent(slug)}/`,
    lastModified: meta.lastModified,
    changeFrequency: "monthly" as const,
    priority: 0.75,
  }));

  // 3. Dynamically Include Valid Active Franchise Opportunity Pages
  const franchisePages: MetadataRoute.Sitemap = [];
  try {
    const opportunities = await getFranchiseOpportunities("active");
    if (Array.isArray(opportunities)) {
      const seenSlugs = new Set<string>();
      for (const item of opportunities) {
        const cleanSlug = normalizeSitemapSlug(item?.slug);
        if (
          item &&
          cleanSlug.length > 0 &&
          (!item.status || String(item.status).toLowerCase() === "active") &&
          !seenSlugs.has(cleanSlug)
        ) {
          seenSlugs.add(cleanSlug);
          const rawDate = item.updatedAt || item.createdAt;
          franchisePages.push({
            url: `${base}/franchise/${encodeURIComponent(cleanSlug)}/`,
            lastModified: rawDate ? new Date(rawDate) : STATIC_LAST_MODIFIED,
            changeFrequency: "weekly" as const,
            priority: 0.8,
          });
        }
      }
    }
  } catch (err) {
    console.warn("[sitemap] Failed to fetch franchise opportunities:", err);
  }

  // 4. Dynamically Include Active Centre Pages (actual URL structure: /locations/stores/<slug>/)
  const centrePages: MetadataRoute.Sitemap = [];
  try {
    const centres = await getCentres("active");
    if (Array.isArray(centres)) {
      const seenSlugs = new Set<string>();
      for (const c of centres) {
        const cleanSlug = normalizeSitemapSlug(c?.slug);
        if (
          c &&
          cleanSlug.length > 0 &&
          (!c.status || String(c.status).toLowerCase() === "active") &&
          !seenSlugs.has(cleanSlug)
        ) {
          seenSlugs.add(cleanSlug);
          const rawDate = c.updatedAt || c.createdAt;
          centrePages.push({
            url: `${base}/locations/stores/${encodeURIComponent(cleanSlug)}/`,
            lastModified: rawDate ? new Date(rawDate) : STATIC_LAST_MODIFIED,
            changeFrequency: "weekly" as const,
            priority: 0.8,
          });
        }
      }
    }
  } catch (err) {
    console.warn("[sitemap] Failed to fetch centres:", err);
  }

  const careerJobPages: MetadataRoute.Sitemap = getAtsJobs().map((job) => ({
    url: `${base}/careers/${encodeURIComponent(job.slug)}/`,
    lastModified: job.postedAt ? new Date(job.postedAt) : STATIC_LAST_MODIFIED,
    changeFrequency: "weekly" as const,
    priority: 0.75,
  }));

  return [...staticPages, ...careerJobPages, ...blogPages, ...franchisePages, ...centrePages];
}
