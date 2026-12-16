import type { Metadata } from "next";
import { Header, Footer, JsonLd } from "../components";
import OurFranchiseOpportunitiesContent from "../franchise-opportunities/components";
import { getFranchiseOpportunities } from "../lib/api";

export const revalidate = 60;

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

export const metadata: Metadata = {
  title: "Cafe Franchise Opportunities Near You | TeaMax Cafe",
  description:
    "Explore TeaMax Cafe franchise opportunities by location. Find an area of interest and connect with our team about investment, requirements and support.",
  alternates: {
    canonical: `${siteUrl}/franchise/`,
  },
  openGraph: {
    title: "Cafe Franchise Opportunities Near You | TeaMax Cafe",
    description:
      "Explore TeaMax Cafe franchise opportunities by location. Find an area of interest and connect with our team about investment, requirements and support.",
    url: `${siteUrl}/franchise/`,
    type: "website",
    images: [
      {
        url: "/images/franchise-hero-combo.jpg",
        width: 1200,
        height: 630,
        alt: "TeaMax Cafe Franchise Opportunities",
      },
    ],
  },
};

export default async function FranchiseOpportunitiesPage() {
  const initialOpportunities = await getFranchiseOpportunities("active").catch(() => []);

  const franchiseListSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl}/franchise/#webpage`,
        url: `${siteUrl}/franchise/`,
        name: "Cafe Franchise Opportunities Near You | TeaMax Cafe",
        description:
          "Explore TeaMax Cafe franchise opportunities by location across India.",
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          { "@type": "ListItem", position: 2, name: "Franchise Opportunities", item: `${siteUrl}/franchise/` },
        ],
      },
    ],
  };

  return (
    <>
      <Header active="/franchise" />
      <OurFranchiseOpportunitiesContent initialOpportunities={initialOpportunities} />
      <Footer />
      <JsonLd data={franchiseListSchema} />
    </>
  );
}
