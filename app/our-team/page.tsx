import type { Metadata } from "next";
import { Header, Footer, JsonLd } from "../components";
import OurTeamContent from "./OurTeamContent";

export const dynamic = "force-static";

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

export const metadata: Metadata = {
    title: "Meet the TeaMax Café Team | Our Vision & Leadership",
    description:
        "Meet the people behind TeaMax Café. Discover our leadership, journey, recognitions, franchise support and commitment to growing our café network across India.",
    keywords: [
        "TeaMax team",
        "TeaMax Café leadership",
        "TeaMax Café founder",
        "TeaMax franchise team",
        "TeaMax company",
    ],
    alternates: {
        canonical: `${siteUrl}/our-team/`,
    },
    openGraph: {
        title: "Meet the People Behind TeaMax Café",
        description:
            "Discover the people, vision and support behind the TeaMax Café franchise network.",
        url: `${siteUrl}/our-team/`,
        type: "website",
        images: [
            {
                url: "/images/cafe-interior.jpg",
                width: 1080,
                height: 864,
                alt: "TeaMax Café leadership and team",
            },
        ],
    },
};

export default function OurTeamPage() {
    const teamSchema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "AboutPage",
                "@id": `${siteUrl}/our-team/#webpage`,
                url: `${siteUrl}/our-team/`,
                name: "Meet the TeaMax Café Team | Our Vision & Leadership",
                isPartOf: { "@id": `${siteUrl}/#website` },
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
                    { "@type": "ListItem", position: 2, name: "Our Team", item: `${siteUrl}/our-team/` },
                ],
            },
        ],
    };

    return (
        <>
            <Header active="/about-us" />
            <main className="tm-page tm-page2">
                <OurTeamContent headingAs="h1" />
            </main>
            <Footer />
            <JsonLd data={teamSchema} />
        </>
    );
}
