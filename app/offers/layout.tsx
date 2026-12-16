import type { Metadata } from "next";
import { JsonLd } from "../components";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

export const metadata: Metadata = {
  title: "TeaMax Cafe Offers | Chai, Burger & Combo Deals",
  description:
    "Explore TeaMax Cafe offers on chai, burgers and food-and-drink combos. Check current deals, validity and applicable terms before planning your visit.",
  alternates: {
    canonical: `${siteUrl}/offers/`,
  },
  openGraph: {
    type: "website",
    title: "TeaMax Cafe Offers | Chai, Burger & Combo Deals",
    description:
      "Explore TeaMax Cafe offers on chai, burgers and food-and-drink combos. Check current deals, validity and applicable terms before planning your visit.",
    url: `${siteUrl}/offers/`,
    images: [
      {
        url: "/images/Teamax-Coffee_-Burger-and-Fries.webp",
        width: 1200,
        height: 630,
        alt: "TeaMax Cafe Offers and Combo Deals",
      },
    ],
  },
};

export default function OffersLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const offersSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${siteUrl}/offers/#webpage`,
        url: `${siteUrl}/offers/`,
        name: "TeaMax Cafe Offers | Chai, Burger & Combo Deals",
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Offers", item: `${siteUrl}/offers/` },
        ],
      },
    ],
  };

  return (
    <>
      {children}
      <JsonLd data={offersSchema} />
    </>
  );
}
