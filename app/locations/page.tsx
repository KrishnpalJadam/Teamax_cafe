import type { Metadata } from "next";
import { Header, Footer, JsonLd } from "../components";
import OurCentresContent from "../ourcentres/components";
import { getCentres } from "../lib/api";

export const revalidate = 60;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

export const metadata: Metadata = {
    title: "TeaMax Cafe Locations | Find a Cafe Near You",
    description: "Find a TeaMax Cafe by city or neighbourhood. Explore listed locations, check cafe details and get directions for your next tea, coffee or snack break.",
    alternates: {
        canonical: `${siteUrl}/locations/`,
    },
    openGraph: {
        title: "TeaMax Cafe Locations | Find a Cafe Near You",
        description: "Find a TeaMax Cafe by city or neighbourhood. Explore listed locations, check cafe details and get directions for your next tea, coffee or snack break.",
        url: `${siteUrl}/locations/`,
        type: "website",
        images: [
            {
                url: "/images/TeaMax-Franchise-Centres-Banner.webp",
                width: 1200,
                height: 630,
                alt: "TeaMax Cafe Locations Across India",
            },
        ],
    },
};

export default async function LocationsPage() {
    const initialCentres = await getCentres("active").catch(() => []);

    const locationsSchema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CollectionPage",
                "@id": `${siteUrl}/locations/#webpage`,
                url: `${siteUrl}/locations/`,
                name: "TeaMax Cafe Locations | Find a Cafe Near You",
                description:
                    "Find a TeaMax Cafe by city or neighbourhood across India.",
                isPartOf: { "@id": `${siteUrl}/#website` },
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
                    { "@type": "ListItem", position: 2, name: "Locations", item: `${siteUrl}/locations/` },
                ],
            },
        ],
    };

    return (
        <>
            <Header active="/locations" />
            <OurCentresContent initialCentres={initialCentres} />
            <Footer />
            <JsonLd data={locationsSchema} />
        </>
    );
}
