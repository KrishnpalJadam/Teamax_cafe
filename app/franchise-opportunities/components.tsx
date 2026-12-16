"use client";

import { useEffect, useMemo, useState } from "react";
import {
    ArrowRight,
    Building2,
    MapPin,
} from "lucide-react";
import Link from "next/link";
import "./coponents.css";
import { getFranchiseOpportunities, type DynamicFranchiseOpportunity } from "../lib/api";

const HERO_IMAGE =
    "https://responsive-cafe-showcase.lovable.app/assets/tea-hero-DMrQZeuN.jpg";

const CAFE_IMAGE =
    "https://responsive-cafe-showcase.lovable.app/assets/cafe-1-2S3WQYFE.jpg";

const defaultFranchiseOpportunities: DynamicFranchiseOpportunity[] = [
    {
        id: "1",
        franchiseName: "TeaMax Cafe – Kompally",
        slug: "teamax-kompally",
        country: "India",
        state: "Telangana",
        city: "Hyderabad",
        shortDescription: "Bring the TeaMax café experience to Kompally, Hyderabad.",
        description:
            "<p>Become a part of the <strong>TeaMax</strong> franchise network and build a memorable café experience.</p>",
        primaryImage: CAFE_IMAGE,
    },
    {
        id: "2",
        franchiseName: "TeaMax Cafe – Gachibowli",
        slug: "teamax-gachibowli",
        country: "India",
        state: "Telangana",
        city: "Hyderabad",
        shortDescription: "Explore a TeaMax franchise opportunity in Gachibowli.",
        description:
            "<p>Partner with TeaMax and create a welcoming destination for tea lovers.</p>",
        primaryImage:
            "https://responsive-cafe-showcase.lovable.app/assets/cafe-1-2S3WQYFE.jpg",
    },
    {
        id: "3",
        franchiseName: "TeaMax Cafe – Indore",
        slug: "teamax-indore",
        country: "India",
        state: "Madhya Pradesh",
        city: "Indore",
        shortDescription: "Build your TeaMax franchise in the vibrant city of Indore.",
        description:
            "<p>Join the TeaMax franchise family and bring quality tea, coffee and food to your city.</p>",
        primaryImage:
            "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1000&auto=format&fit=crop&q=80",
    },
    {
        id: "4",
        franchiseName: "TeaMax Cafe – Bhopal",
        slug: "teamax-bhopal",
        country: "India",
        state: "Madhya Pradesh",
        city: "Bhopal",
        shortDescription: "Discover the TeaMax franchise opportunity in Bhopal.",
        description:
            "<p>Create a warm café destination for tea and coffee lovers with TeaMax.</p>",
        primaryImage:
            "https://images.unsplash.com/photo-1559925393-8be0ec4767c8?w=1000&auto=format&fit=crop&q=80",
    },
];

type Props = {
    initialOpportunities?: DynamicFranchiseOpportunity[];
};

function normalizeText(value?: string | null): string {
    return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function toFilterKey(value?: string | null): string {
    return normalizeText(value).toLowerCase();
}

function countCapitalizedWords(value: string): number {
    return value
        .split(" ")
        .filter((word) => word.length > 0 && word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase())
        .length;
}

function formatDisplayLabel(value: string): string {
    return value
        .split(" ")
        .map((word) =>
            word.length > 0 && word === word.toLowerCase()
                ? word[0].toUpperCase() + word.slice(1)
                : word
        )
        .join(" ");
}

function uniqueSortedOptions(values: Array<string | undefined | null>): string[] {
    const map = new Map<string, string>();
    for (const raw of values) {
        const clean = normalizeText(raw);
        if (!clean) continue;
        const formatted = formatDisplayLabel(clean);
        const key = formatted.toLowerCase();
        const existing = map.get(key);
        if (!existing || countCapitalizedWords(formatted) > countCapitalizedWords(existing)) {
            map.set(key, formatted);
        }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b));
}

function normalizeOpportunityList(list: DynamicFranchiseOpportunity[]): DynamicFranchiseOpportunity[] {
    return list.map((item) => ({
        ...item,
        slug: typeof item.slug === "string" ? item.slug.trim() : "",
        country: normalizeText(item.country) || "India",
        state: normalizeText(item.state),
        city: normalizeText(item.city),
    }));
}

export default function OurFranchiseOpportunitiesContent({ initialOpportunities }: Props = {}) {
    const [opportunities, setOpportunities] = useState<DynamicFranchiseOpportunity[]>(() =>
        initialOpportunities && initialOpportunities.length > 0
            ? normalizeOpportunityList(initialOpportunities)
            : defaultFranchiseOpportunities
    );

    useEffect(() => {
        getFranchiseOpportunities('active').then((data) => {
            if (data && data.length > 0) {
                setOpportunities(normalizeOpportunityList(data));
            }
        });
    }, []);

    const [country, setCountry] = useState("");
    const [state, setState] = useState("");
    const [city, setCity] = useState("");
    const [appliedFilters, setAppliedFilters] = useState({
        country: "",
        state: "",
        city: "",
    });

    const availableCountries = useMemo(
        () => uniqueSortedOptions(opportunities.map((item) => item.country)),
        [opportunities]
    );

    const availableStates = useMemo(() => {
        const selectedCountryKey = toFilterKey(country);
        return uniqueSortedOptions(
            opportunities
                .filter((item) => !selectedCountryKey || toFilterKey(item.country) === selectedCountryKey)
                .map((item) => item.state)
        );
    }, [opportunities, country]);

    const availableCities = useMemo(() => {
        const selectedCountryKey = toFilterKey(country);
        const selectedStateKey = toFilterKey(state);
        return uniqueSortedOptions(
            opportunities
                .filter(
                    (item) =>
                        (!selectedCountryKey || toFilterKey(item.country) === selectedCountryKey) &&
                        (!selectedStateKey || toFilterKey(item.state) === selectedStateKey)
                )
                .map((item) => item.city)
        );
    }, [opportunities, country, state]);

    const visibleOpportunities = useMemo(() => {
        const filterCountryKey = toFilterKey(appliedFilters.country);
        const filterStateKey = toFilterKey(appliedFilters.state);
        const filterCityKey = toFilterKey(appliedFilters.city);

        return opportunities.filter(
            (item) =>
                (!filterCountryKey || toFilterKey(item.country) === filterCountryKey) &&
                (!filterStateKey || toFilterKey(item.state) === filterStateKey) &&
                (!filterCityKey || toFilterKey(item.city) === filterCityKey)
        );
    }, [opportunities, appliedFilters]);

    const activeLocationLabel =
        appliedFilters.city || appliedFilters.state || appliedFilters.country;

    function handleSearch(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setAppliedFilters({ country, state, city });
    }

    function resetFilters() {
        setCountry("");
        setState("");
        setCity("");
        setAppliedFilters({
            country: "",
            state: "",
            city: "",
        });
    }

    return (
        <main className="tm-centres">
            {/* Hero */}
            <section className="tm-hero">
                <img
                    className="tm-hero-image"
                    src={HERO_IMAGE}
                    alt="TeaMax café"
                />
                <div className="tm-hero-overlay" />
                <div className="tm-container tm-hero-content">
                    <div className="tm-eyebrow">
                        <span />
                        FRANCHISE OPPORTUNITIES
                    </div>
                    <h1>
                        Find Your TeaMax
                        <br />
                        <span>Opportunity</span>
                    </h1>
                    <p className="text-dark2">
                        Be a part of our growing café network and bring the TeaMax
                        experience to your city.
                    </p>
                    <div className="tm-hero-slogan">
                        Good Tea,
                        <br />
                        <span>Brighter Business.</span>
                    </div>
                </div>
            </section>

            <div className="tm-container tm-main-content">
                {/* Country, State and City filters */}
                <form className="tm-filter-panel" onSubmit={handleSearch}>


                    <div className="tm-filter-field">
                        <label htmlFor="tm-country">Country</label>

                        <div className="tm-select-wrap">
                            <MapPin size={19} />

                            <select
                                id="tm-country"
                                value={country}
                                onChange={(event) => {
                                    setCountry(event.target.value);
                                    setState("");
                                    setCity("");
                                }}
                            >
                                <option value="">All Countries</option>
                                {availableCountries.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="tm-filter-field">
                        <label htmlFor="tm-state">State</label>
                        <div className="tm-select-wrap">
                            <MapPin size={19} />
                            <select
                                id="tm-state"
                                value={state}
                                onChange={(event) => {
                                    setState(event.target.value);
                                    setCity("");
                                }}
                            >
                                <option value="">All States</option>
                                {availableStates.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="tm-filter-field">
                        <label htmlFor="tm-city">City</label>
                        <div className="tm-select-wrap">
                            <Building2 size={19} />
                            <select
                                id="tm-city"
                                value={city}
                                onChange={(event) => setCity(event.target.value)}
                            >
                                <option value="">All Cities</option>
                                {availableCities.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <button type="submit" className="tm-button tm-search-button">
                        Search <ArrowRight size={18} />
                    </button>
                </form>

                {/* Franchise opportunity cards */}
                <section className="tm-results" id="tm-franchise-opportunities">
                    <div className="tm-results-heading">
                        <div>
                            <span className="tm-section-label">
                                EXPLORE FRANCHISE OPPORTUNITIES
                            </span>
                            <h2>
                                {visibleOpportunities.length} TeaMax{" "}
                                {visibleOpportunities.length === 1
                                    ? "Opportunity"
                                    : "Opportunities"}
                                {activeLocationLabel ? ` in ${activeLocationLabel}` : ""}
                            </h2>
                            <p>
                                Find the right location to start your TeaMax franchise.
                            </p>
                        </div>
                    </div>

                    {visibleOpportunities.length > 0 ? (
                        <div className="tm-cafe-grid">
                            {visibleOpportunities.map((item) => (
                                <article className="tm-cafe-card" key={item.id}>
                                    <div className="tm-cafe-image-wrap">
                                        <img
                                            className="tm-cafe-image"
                                            src={item.primaryImage || CAFE_IMAGE}
                                            alt={item.franchiseName}
                                            loading="lazy"
                                        />
                                        {/* <span className="tm-open-badge">
                                            <span />
                                            FRANCHISE AVAILABLE
                                        </span> */}
                                    </div>

                                    <div className="tm-cafe-body">
                                        <div className="tm-cafe-title-row">
                                            <h3>{item.franchiseName}</h3>
                                        </div>

                                        <p className="tm-cafe-address">
                                            <MapPin size={18} />
                                            <span>
                                                {item.city}, {item.state}, {item.country}
                                            </span>
                                        </p>

                                        <p className="tm-franchise-description">
                                            {item.shortDescription}
                                        </p>

                                        <div className="tm-cafe-actions ">
                                            <Link
                                                className="tm-button tm-view-button view2"
                                                href={`/franchise/${String(item.slug || "").trim()}/`}
                                            >
                                                View Opportunity <ArrowRight size={17} />
                                            </Link>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="tm-empty-state">
                            <MapPin size={36} />
                            <h3>No franchise opportunities found</h3>
                            <p>Try selecting another country, state or city.</p>
                            <button
                                className="tm-button tm-view-button"
                                type="button"
                                onClick={resetFilters}
                            >
                                Show all opportunities <ArrowRight size={17} />
                            </button>
                        </div>
                    )}
                </section>

                {/* Bottom call to action */}
                <section className="tm-bottom-cta">
                    <div>
                        <span className="tm-section-label">
                            BUILD YOUR BUSINESS WITH TEAMAX
                        </span>
                        <h2>Bring the TeaMax experience to your city.</h2>
                        <p>Explore an opportunity and take the next step.</p>
                    </div>
                    <Link
                        href="/locations/"
                        className="tm-button tm-cta-button"
                    >
                        Explore Locations <ArrowRight size={18} />
                    </Link>
                </section>
            </div>
        </main>
    );
}
