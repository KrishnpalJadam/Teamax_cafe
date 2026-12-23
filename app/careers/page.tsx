import type { Metadata } from "next";
import { Header, Footer, JsonLd } from "../components";
import { fetchLiveAtsJobs } from "./careers-data";
import { CareersClient } from "./CareersClient";
import "./careers.css";

export const dynamic = "force-dynamic";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

export const metadata: Metadata = {
  title: "Careers at TeaMax Cafe | Join Ashoka Group F&B Team",
  description:
    "Explore open roles at TeaMax Cafe, a venture of Ashoka Group. Search café operations, barista and franchise development jobs across India and apply in seconds.",
  keywords: [
    "TeaMax Cafe careers",
    "TeaMax jobs",
    "Ashoka Group careers",
    "cafe jobs Hyderabad",
    "barista jobs Bengaluru",
    "franchise development jobs India",
  ],
  alternates: {
    canonical: `${siteUrl}/careers/`,
  },
  openGraph: {
    title: "Careers at TeaMax Cafe | Join Ashoka Group F&B Team",
    description:
      "Explore open roles at TeaMax Cafe across India. Apply quickly with just your name, mobile number, and resume.",
    url: `${siteUrl}/careers/`,
    type: "website",
    images: [
      {
        url: "/images/cafe-interior.jpg",
        width: 1080,
        height: 864,
        alt: "Careers at TeaMax Café",
      },
    ],
  },
};

export default async function CareersPage() {
  const jobs = (await fetchLiveAtsJobs()) || [];

  const careersSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${siteUrl}/careers/#webpage`,
        url: `${siteUrl}/careers/`,
        name: "Careers at TeaMax Cafe | Join Ashoka Group F&B Team",
        description:
          "Open career opportunities at TeaMax Cafe across India.",
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
          {
            "@type": "ListItem",
            position: 2,
            name: "Careers",
            item: `${siteUrl}/careers/`,
          },
        ],
      },
    ],
  };

  return (
    <>
      <Header active="/careers" />
      <CareersClient jobs={jobs} />
      <Footer />
      <JsonLd data={careersSchema} />
    </>
  );
}
