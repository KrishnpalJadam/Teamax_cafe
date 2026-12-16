import type { Metadata } from "next";
import { Suspense } from "react";
import { permanentRedirect } from "next/navigation";
import "../../../ourcentres/stores/components.css";
import {
    StoreHero,
    StoreFeatures,
    StorePromos,
    StoreSections,
    StoreDataProvider,
} from "../../../ourcentres/stores/components";
import { Footer, Header, JsonLd } from "../../../components";
import { getCentres, getCentreBySlugOrId } from "../../../lib/api";

export const dynamic = "auto";
export const dynamicParams = true;
export const revalidate = 60;

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

const DEFAULT_STORE_OG_IMAGE = `${siteUrl}/images/cafe-interior.jpg`;

type PageProps = {
    params: Promise<{ slug: string }>;
};

function decodeSlug(rawSlug: string): string {
    try {
        return decodeURIComponent(rawSlug);
    } catch {
        return rawSlug;
    }
}

function cleanText(value?: string | null): string {
    return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function buildStoreTitle(centre: any): string {
    const customSeoTitle = cleanText(centre?.seoTitle);
    if (customSeoTitle) return customSeoTitle;

    const name = cleanText(centre?.name) || "TeaMax Cafe";
    const city = cleanText(centre?.city);
    const hasBrand = /teamax/i.test(name);
    const hasCity = city ? name.toLowerCase().includes(city.toLowerCase()) : false;

    if (hasBrand) {
        if (city && !hasCity) {
            return `${name}, ${city} | Menu & Timings`;
        }
        return `${name} | Menu, Timings & Directions`;
    }

    return `${name} | TeaMax Cafe${city ? ` ${city}` : ""}`;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
    try {
        const centres = await getCentres("active");
        if (!Array.isArray(centres)) return [];

        const uniqueSlugs = Array.from(
            new Set(
                centres
                    .filter(
                        (item: any) =>
                            item &&
                            typeof item.slug === "string" &&
                            item.slug.trim().length > 0
                    )
                    .map((item: any) => item.slug.trim())
            )
        );

        return uniqueSlugs.map((slug) => ({ slug }));
    } catch (error) {
        console.warn("[StoreSlugPage] Failed to generate static params:", error);
        return [];
    }
}

export async function generateMetadata({
    params,
}: PageProps): Promise<Metadata> {
    const { slug: rawSlug } = await params;
    const slug = decodeSlug(rawSlug).trim();

    const centre = await getCentreBySlugOrId(slug);
    const canonicalSlug = (centre?.slug || slug).trim();
    const canonical = `${siteUrl}/locations/stores/${encodeURIComponent(
        canonicalSlug
    )}/`;

    if (!centre) {
        return {
            title: "TeaMax Cafe Outlets | Find Cafe Timings, Menu & Location",
            description:
                "Explore TeaMax Cafe outlets across India. Check café locations, opening hours, exclusive offers, facilities and menu offerings.",
            alternates: {
                canonical,
            },
            openGraph: {
                title: "TeaMax Cafe Outlets | Find Cafe Timings, Menu & Location",
                description: "Your neighborhood spot for good tea and good food.",
                url: canonical,
                type: "website",
                images: [DEFAULT_STORE_OG_IMAGE],
            },
        };
    }

    const name = cleanText(centre.name) || "TeaMax Cafe";
    const city = cleanText(centre.city);
    const state = cleanText(centre.state);

    const title = buildStoreTitle(centre);
    const description =
        cleanText(centre.metaDescription) ||
        `Visit ${name}${city ? ` in ${city}` : ""}${state ? `, ${state}` : ""}. Explore our menu, offers, café facilities and opening hours.`;

    const ogImage =
        typeof centre.coverImage === "string" && centre.coverImage.trim()
            ? centre.coverImage.trim()
            : DEFAULT_STORE_OG_IMAGE;

    return {
        title,
        description,
        alternates: {
            canonical,
        },
        openGraph: {
            title,
            description,
            url: canonical,
            type: "website",
            images: [ogImage],
        },
        robots: {
            index: true,
            follow: true,
        },
    };
}

export default async function StoreSlugPage({ params }: PageProps) {
    const { slug: rawSlug } = await params;
    const decodedSlug = decodeSlug(rawSlug);
    const slug = decodedSlug.trim();

    if (slug && decodedSlug !== slug) {
        permanentRedirect(`/locations/stores/${encodeURIComponent(slug)}/`);
    }

    const centre = await getCentreBySlugOrId(slug);
    const canonicalSlug = (centre?.slug || slug).trim();
    const pageUrl = `${siteUrl}/locations/stores/${encodeURIComponent(canonicalSlug)}/`;
    const centreName = cleanText(centre?.name) || "TeaMax Cafe";
    const city = cleanText(centre?.city);
    const state = cleanText(centre?.state);
    const address = cleanText(centre?.address);
    const phone = cleanText(centre?.contactNumber);
    const image =
        typeof centre?.coverImage === "string" && centre.coverImage.trim()
            ? centre.coverImage.trim()
            : DEFAULT_STORE_OG_IMAGE;

    const storeSchema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CafeOrCoffeeShop",
                "@id": `${pageUrl}#cafe`,
                name: centreName,
                url: pageUrl,
                image,
                servesCuisine: ["Indian", "Tea", "Coffee", "Cafe"],
                priceRange: "₹",
                ...(phone ? { telephone: phone } : {}),
                ...(address || city || state
                    ? {
                          address: {
                              "@type": "PostalAddress",
                              ...(address ? { streetAddress: address } : {}),
                              ...(city ? { addressLocality: city } : {}),
                              ...(state ? { addressRegion: state } : {}),
                              addressCountry: "IN",
                          },
                      }
                    : {}),
                parentOrganization: { "@id": `${siteUrl}/#organization` },
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
                    { "@type": "ListItem", position: 2, name: "Locations", item: `${siteUrl}/locations/` },
                    { "@type": "ListItem", position: 3, name: centreName, item: pageUrl },
                ],
            },
        ],
    };

    return (
        <div className="tm-page">
            <Header active="/locations" />
            <Suspense fallback={<div style={{ minHeight: "60vh" }} />}>
                <StoreDataProvider slug={slug} initialCentre={centre}>
                    <main className="tm-container tm-main">
                        <StoreHero />
                        <StoreFeatures />
                        <StorePromos />
                        <StoreSections />
                    </main>
                </StoreDataProvider>
            </Suspense>
            <Footer />
            <JsonLd data={storeSchema} />
        </div>
    );
}
