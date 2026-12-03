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
import { Footer, Header } from "../../../components";
import { getCentres, getCentreBySlugOrId } from "../../../lib/api";

export const dynamic = "auto";
export const dynamicParams = true;
export const revalidate = 60;

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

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
            },
        };
    }

    const name = centre.name || "TeaMax Cafe";
    const city = centre.city || "";
    const state = centre.state || "";

    const title =
        centre.seoTitle || `${name} | TeaMax Cafe${city ? ` ${city}` : ""}`;
    const description =
        centre.metaDescription ||
        `Visit ${name}${city ? ` in ${city}` : ""}${state ? `, ${state}` : ""}. Explore our menu, offers, café facilities and opening hours.`;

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
            images: centre.coverImage ? [centre.coverImage] : [],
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
        </div>
    );
}
