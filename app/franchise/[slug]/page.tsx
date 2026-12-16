import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Header, Footer, JsonLd } from "../../components";
import { FranchiseOpportunityDetails } from "../../franchise-opportunities/[slug]/components";
import { getFranchiseOpportunities, getFranchiseOpportunityBySlug } from "../../lib/api";

export const dynamic = "auto";
export const dynamicParams = true;
export const revalidate = 60;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";
const DEFAULT_FRANCHISE_OG_IMAGE = `${siteUrl}/images/franchise-hero-combo.jpg`;

type PageProps = {
    params: Promise<{ slug: string }>;
};

function cleanText(value?: string | null): string {
    return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function buildOpportunitySeo(item: any, slug: string) {
    const formattedCity = slug
        .replace(/^teamax-/, "")
        .replace(/-/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const city = cleanText(item?.city) || formattedCity;
    const state = cleanText(item?.state);
    const locationLabel = city || state || formattedCity;
    const isHyderabadTarget =
        city.toLowerCase().includes("hyderabad") ||
        slug.toLowerCase().includes("hyderabad");

    const rawSeoTitle = cleanText(item?.seoTitle);
    const rawMetaDesc = cleanText(item?.metaDescription);
    const rawShortDesc = cleanText(item?.shortDescription);

    // Guard against copied default Hyderabad placeholder text on non-Hyderabad city pages
    const hasCopiedHyderabadTitle =
        !isHyderabadTarget && /\bhyderabad\b/i.test(rawSeoTitle);
    const hasCopiedHyderabadDesc =
        !isHyderabadTarget && /\bhyderabad\b/i.test(rawMetaDesc);

    const title =
        rawSeoTitle && !hasCopiedHyderabadTitle
            ? rawSeoTitle
            : `Tea Franchise Opportunity in ${locationLabel} | TeaMax Cafe`;

    const description =
        rawMetaDesc && !hasCopiedHyderabadDesc
            ? rawMetaDesc
            : rawShortDesc && rawShortDesc.length >= 70 && !/^4\./.test(rawShortDesc)
                ? rawShortDesc.slice(0, 158)
                : `Start a TeaMax Cafe franchise in ${locationLabel}${state && !locationLabel.toLowerCase().includes(state.toLowerCase()) ? `, ${state}` : ""}. Low investment, zero royalty, chef-less operations and complete setup support.`;

    const keywords = item?.seoKeywords
        ? item.seoKeywords.split(",").map((k: string) => k.trim()).filter(Boolean)
        : [`TeaMax ${locationLabel}`, "tea cafe franchise", "zero royalty franchise"];

    return { formattedCity, city, state, title, description, keywords };
}

export async function generateStaticParams() {
    const list = await getFranchiseOpportunities("active");
    return list
        .map(({ slug }) => (typeof slug === "string" ? slug.trim() : ""))
        .filter(Boolean)
        .map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    const item = await getFranchiseOpportunityBySlug(slug);
    const { title, description, keywords } = buildOpportunitySeo(item, slug);
    const canonicalSlug = (item?.slug || slug).trim();
    const pageUrl = `${siteUrl}/franchise/${encodeURIComponent(canonicalSlug)}/`;
    const ogImage =
        typeof item?.primaryImage === "string" && item.primaryImage.trim()
            ? item.primaryImage.trim()
            : DEFAULT_FRANCHISE_OG_IMAGE;

    return {
        title,
        description,
        keywords,
        robots: {
            index: Boolean(item),
            follow: true,
            googleBot: {
                index: Boolean(item),
                follow: true,
                "max-image-preview": "large",
                "max-snippet": -1,
                "max-video-preview": -1,
            },
        },
        alternates: {
            canonical: pageUrl,
        },
        openGraph: {
            type: "website",
            title,
            description,
            url: pageUrl,
            images: [ogImage],
        },
    };
}

export default async function FranchiseOpportunitySlugPage({ params }: PageProps) {
    const { slug } = await params;
    const opportunity = await getFranchiseOpportunityBySlug(slug);

    if (!opportunity) {
        const activeList = await getFranchiseOpportunities("active").catch(() => []);
        if (Array.isArray(activeList) && activeList.length > 0) {
            const caseMatch = activeList.find(
                (entry) =>
                    typeof entry?.slug === "string" &&
                    entry.slug.trim().toLowerCase() === slug.trim().toLowerCase()
            );
            if (caseMatch?.slug) {
                permanentRedirect(`/franchise/${encodeURIComponent(caseMatch.slug.trim())}/`);
            }
            notFound();
        }
    }

    if (opportunity?.slug && opportunity.slug.trim() !== slug) {
        permanentRedirect(`/franchise/${encodeURIComponent(opportunity.slug.trim())}/`);
    }

    const { formattedCity, title, description } = buildOpportunitySeo(opportunity, slug);

    const fallbackOpportunity = {
        id: slug,
        franchiseName: `TeaMax Cafe – ${formattedCity}`,
        slug,
        country: "India",
        state: "Telangana",
        city: formattedCity,
        shortDescription: "Explore a TeaMax franchise opportunity in your city.",
        description: "<p>Partner with TeaMax and create a welcoming destination for tea lovers.</p>",
        primaryImage: "https://responsive-cafe-showcase.lovable.app/assets/cafe-1-2S3WQYFE.jpg",
    };

    const activeOpp = opportunity || fallbackOpportunity;
    const pageUrl = `${siteUrl}/franchise/${encodeURIComponent(slug.trim())}/`;
    const opportunitySchema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "@id": `${pageUrl}#webpage`,
                url: pageUrl,
                name: title,
                description,
                isPartOf: { "@id": `${siteUrl}/#website` },
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
                    { "@type": "ListItem", position: 2, name: "Franchise Opportunities", item: `${siteUrl}/franchise/` },
                    { "@type": "ListItem", position: 3, name: cleanText(activeOpp.franchiseName) || title, item: pageUrl },
                ],
            },
        ],
    };

    return (
        <>
            <Header active="/franchise" />
            <FranchiseOpportunityDetails
                opportunity={activeOpp}
                slug={slug}
            />
            <Footer />
            <JsonLd data={opportunitySchema} />
        </>
    );
}
