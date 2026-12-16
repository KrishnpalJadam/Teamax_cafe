import { permanentRedirect } from "next/navigation";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{
    slug?: string | string[];
    id?: string | string[];
}>;

export default async function StorePage({
    searchParams,
}: {
    searchParams: SearchParams;
}) {
    const params = await searchParams;
    const rawSlug = Array.isArray(params?.slug)
        ? params.slug[0]
        : params?.slug;
    const rawId = Array.isArray(params?.id) ? params.id[0] : params?.id;
    const target = (rawSlug || rawId || "").trim().replace(/^\/+|\/+$/g, "");

    if (target) {
        permanentRedirect(`/locations/stores/${encodeURIComponent(target)}/`);
    }

    permanentRedirect("/locations/");
}

