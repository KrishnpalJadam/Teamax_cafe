import type { ComponentType } from "react";
import type { Metadata } from "next";
import { JsonLd } from "../components";

// @ts-expect-error PrivacyPolicy is an existing JavaScript JSX component.
import PrivacyPolicy from "./PrivacyPolicy";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://www.teamaxcafe.in";

export const metadata: Metadata = {
    title: "Privacy & Refund Policy | TeaMax Cafe India",
    description:
        "Read TeaMax Cafe India's privacy and refund policy, including information collection, data use, cookies, third-party links and contact details.",
    alternates: {
        canonical: `${siteUrl}/privacy-policy/`,
    },
    openGraph: {
        title: "Privacy & Refund Policy | TeaMax Cafe India",
        description:
            "Read TeaMax Cafe India's privacy and refund policy, including information collection, data use, cookies, third-party links and contact details.",
        url: `${siteUrl}/privacy-policy/`,
        type: "website",
        images: [
            {
                url: "/images/cafe-interior.jpg",
                width: 1080,
                height: 864,
                alt: "TeaMax Cafe India Privacy Policy",
            },
        ],
    },
};

export default function PrivacyPolicyPage() {
    const PolicyComponent = PrivacyPolicy as ComponentType;
    const privacySchema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "WebPage",
                "@id": `${siteUrl}/privacy-policy/#webpage`,
                url: `${siteUrl}/privacy-policy/`,
                name: "Privacy & Refund Policy | TeaMax Cafe India",
                isPartOf: { "@id": `${siteUrl}/#website` },
            },
            {
                "@type": "BreadcrumbList",
                itemListElement: [
                    { "@type": "ListItem", position: 1, name: "Home", item: `${siteUrl}/` },
                    { "@type": "ListItem", position: 2, name: "Privacy Policy", item: `${siteUrl}/privacy-policy/` },
                ],
            },
        ],
    };

    return (
        <>
            <PolicyComponent />
            <JsonLd data={privacySchema} />
        </>
    );
}
