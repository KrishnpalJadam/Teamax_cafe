import type { Metadata } from "next";
import { Suspense } from "react";
import { Header, Footer } from "../../components";
import { getCentreBySlugOrId, getCentrePosMenu } from "../../lib/api";
import { OnlineOrderClient } from "./OnlineOrderClient";
import "./order.css";

export const dynamic = "force-dynamic";

const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

type PageProps = {
    params: Promise<{ slug: string }>;
};

function decodeSlug(raw: string): string {
    try {
        return decodeURIComponent(raw).trim();
    } catch {
        return raw.trim();
    }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug: rawSlug } = await params;
    const slug = decodeSlug(rawSlug);
    const [centre, posMenu] = await Promise.all([
        getCentreBySlugOrId(slug),
        getCentrePosMenu(slug),
    ]);

    const name = centre?.name || posMenu?.cafe?.name || "TeaMax Cafe";
    const city = centre?.city ? ` – ${centre.city}` : "";
    const title = `Order Online | ${name}${city}`;
    const description = `Order freshly brewed chai, coffee, and snacks online from ${name}${city}. Scan QR at your table for Dine-In or order ahead for Takeaway.`;
    const canonical = `${siteUrl}/order/${encodeURIComponent(slug)}/`;

    return {
        title,
        description,
        alternates: { canonical },
        openGraph: {
            title,
            description,
            url: canonical,
            type: "website",
            images: centre?.coverImage ? [centre.coverImage] : [],
        },
    };
}

export default async function CafeOnlineOrderPage({ params }: PageProps) {
    const { slug: rawSlug } = await params;
    const slug = decodeSlug(rawSlug);

    const [centre, posMenu] = await Promise.all([
        getCentreBySlugOrId(slug),
        getCentrePosMenu(slug),
    ]);

    return (
        <div className="tm-page">
            <Header active="/locations" />
            <Suspense fallback={<div className="tmo-loading-shell">Loading cafe menu...</div>}>
                <OnlineOrderClient
                    slug={slug}
                    initialCentre={centre}
                    initialPosMenu={posMenu}
                />
            </Suspense>
            <Footer />
        </div>
    );
}
