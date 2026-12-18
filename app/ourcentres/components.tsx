"use client";

import { useMemo, useState, useEffect } from "react";
import {
    ArrowRight,
    Building2,
    Clock3,
    Globe,
    MapPin,
    Navigation,
    Star,
    Utensils,
} from "lucide-react";
import "./components.css";
import Link from "next/link";
import { getCentres } from "../lib/api";
import {
    calculateDistanceKm,
    extractCentreCoords,
    formatDistance,
    formatDuration,
    GeoCoords,
    useBatchRoadDistances,
    useUserLocation,
} from "../lib/geolocation";

const HERO_IMAGE =
    "https://i.ibb.co/ZpPMTscJ/Tea-Max-Franchise-Centres-Banner.webp";

const CAFE_IMAGE =
    "https://responsive-cafe-showcase.lovable.app/assets/cafe-1-2S3WQYFE.jpg";

const FOOD_IMAGE =
    "https://responsive-cafe-showcase.lovable.app/assets/food-1-DU2DeWu7.jpg";

type Cafe = {
    id: number | string;
    slug: string;
    name: string;
    locality: string;
    address: string;
    city: string;
    state: string;
    country: string;
    rating: number;
    reviews: number;
    hours: string;
    latitude?: number | null;
    longitude?: number | null;
    mapUrl?: string | null;
    googleMapUrl?: string | null;
    coords?: GeoCoords | null;
};

const cafes: Cafe[] = [
    {
        id: 1,
        slug: "kompally",
        name: "TeaMax Cafe – Kompally",
        locality: "Kompally",
        address:
            "Plot No. 12, Kompally Main Road, Kompally, Hyderabad, Telangana 500014",
        city: "Hyderabad",
        state: "Telangana",
        country: "India",
        rating: 4.6,
        reviews: 230,
        hours: "7:00 AM – 11:00 PM",
        latitude: 17.5403,
        longitude: 78.4856,
        coords: { lat: 17.5403, lng: 78.4856 },
    },

];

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

function formatCentresList(data: any[]) {
    return data.map((c: any) => ({
        id: c.id,
        slug: typeof c.slug === "string" ? c.slug.trim() : "",
        name: c.name,
        locality: normalizeText(c.locality || c.city),
        address: c.address,
        city: normalizeText(c.city),
        state: normalizeText(c.state),
        country: normalizeText(c.country) || "India",
        rating: c.averageRating || 4.6,
        reviews: c.reviewCount || 230,
        hours: "7:00 AM – 11:00 PM",
        image: c.coverImage || CAFE_IMAGE,
        latitude: c.latitude ?? null,
        longitude: c.longitude ?? null,
        mapUrl: c.mapUrl,
        googleMapUrl: c.googleMapUrl,
        coords: extractCentreCoords(c),
    }));
}

export default function OurCentresContent({
    initialCentres = [],
}: {
    initialCentres?: any[];
} = {}) {
    const [country, setCountry] = useState("");
    const [state, setState] = useState("");
    const [city, setCity] = useState("");
    const [locality, setLocality] = useState("");
    const [sortBy, setSortBy] = useState("nearest");
    const { coords: userCoords, status: locationStatus, requestLocation } = useUserLocation();
    const [dbCafes, setDbCafes] = useState<any[]>(() =>
        Array.isArray(initialCentres) && initialCentres.length > 0
            ? formatCentresList(initialCentres)
            : []
    );
    const [appliedFilters, setAppliedFilters] = useState({
        country: "",
        state: "",
        city: "",
        locality: "",
    });

    useEffect(() => {
        let mounted = true;
        getCentres().then((data) => {
            if (mounted && Array.isArray(data) && data.length > 0) {
                setDbCafes(formatCentresList(data));
            }
        });
        return () => {
            mounted = false;
        };
    }, []);

    const allCafes = dbCafes.length > 0 ? dbCafes : cafes;

    const coordItems = useMemo(
        () => allCafes.map((c) => ({ id: String(c.id), coords: c.coords ?? extractCentreCoords(c) })),
        [allCafes]
    );
    const roadDistances = useBatchRoadDistances(userCoords, coordItems);

    const availableCountries = useMemo(() => {
        return uniqueSortedOptions(allCafes.map((c) => c.country));
    }, [allCafes]);

    const availableStates = useMemo(() => {
        const selectedCountryKey = toFilterKey(country);
        return uniqueSortedOptions(
            allCafes
                .filter((c) => !selectedCountryKey || toFilterKey(c.country) === selectedCountryKey)
                .map((c) => c.state)
        );
    }, [allCafes, country]);

    const availableCities = useMemo(() => {
        const selectedCountryKey = toFilterKey(country);
        const selectedStateKey = toFilterKey(state);
        return uniqueSortedOptions(
            allCafes
                .filter(
                    (c) =>
                        (!selectedCountryKey || toFilterKey(c.country) === selectedCountryKey) &&
                        (!selectedStateKey || toFilterKey(c.state) === selectedStateKey)
                )
                .map((c) => c.city)
        );
    }, [allCafes, country, state]);

    const availableLocalities = useMemo(() => {
        const selectedCountryKey = toFilterKey(country);
        const selectedStateKey = toFilterKey(state);
        const selectedCityKey = toFilterKey(city);
        return uniqueSortedOptions(
            allCafes
                .filter(
                    (c) =>
                        (!selectedCountryKey || toFilterKey(c.country) === selectedCountryKey) &&
                        (!selectedStateKey || toFilterKey(c.state) === selectedStateKey) &&
                        (!selectedCityKey || toFilterKey(c.city) === selectedCityKey)
                )
                .map((c) => c.locality)
        );
    }, [allCafes, country, state, city]);

    const visibleCafes = useMemo(() => {
        const filterCountryKey = toFilterKey(appliedFilters.country);
        const filterStateKey = toFilterKey(appliedFilters.state);
        const filterCityKey = toFilterKey(appliedFilters.city);
        const filterLocalityKey = toFilterKey(appliedFilters.locality);

        const filtered = allCafes.filter((cafe) => {
            const matchesCountry =
                !filterCountryKey || toFilterKey(cafe.country) === filterCountryKey;
            const matchesState =
                !filterStateKey || toFilterKey(cafe.state) === filterStateKey;
            const matchesCity =
                !filterCityKey || toFilterKey(cafe.city) === filterCityKey;
            const matchesLocality =
                !filterLocalityKey || toFilterKey(cafe.locality) === filterLocalityKey;

            return matchesCountry && matchesState && matchesCity && matchesLocality;
        });

        const withDistance = filtered.map((cafe) => {
            const road = roadDistances[String(cafe.id)];
            if (road) {
                return {
                    ...cafe,
                    distanceKm: road.distanceKm,
                    durationMin: road.durationMin,
                    isRoute: true,
                };
            }
            const cafeCoords = cafe.coords ?? extractCentreCoords(cafe);
            const distanceKm =
                userCoords && cafeCoords ? calculateDistanceKm(userCoords, cafeCoords) : null;
            return { ...cafe, distanceKm, durationMin: null, isRoute: false };
        });

        if (sortBy === "rating") {
            return withDistance.sort((a, b) => b.rating - a.rating);
        }

        if (sortBy === "name") {
            return withDistance.sort((a, b) => a.name.localeCompare(b.name));
        }

        return withDistance.sort((a, b) => {
            if (a.distanceKm != null && b.distanceKm != null) return a.distanceKm - b.distanceKm;
            if (a.distanceKm != null) return -1;
            if (b.distanceKm != null) return 1;
            return a.name.localeCompare(b.name);
        });
    }, [allCafes, appliedFilters, sortBy, userCoords, roadDistances]);

    const activeLocationLabel =
        appliedFilters.locality ||
        appliedFilters.city ||
        appliedFilters.state ||
        appliedFilters.country;

    function handleSearch(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();

        setAppliedFilters({
            country,
            state,
            city,
            locality,
        });
    }

    return (
        <main className="tm-centres">
            {/* Hero */}
            <section className="tm-hero">
                <img
                    className="tm-hero-image"
                    src="/images/TeaMax-Franchise-Centres-Banner.webp"
                    alt="TeaMax coffee and fresh bakery"
                />

                <div className="tm-hero-overlay" />

                <div className="tm-container tm-hero-content">
                    <div className="tm-eyebrow">
                        <span />
                        OUR CENTRES
                    </div>

                    <h1>
                        Find Your TeaMax
                        <br />
                        <span>Cafe</span>
                    </h1>

                    <p className="text-dark2">
                        Your neighbourhood spot for good tea, fresh coffee
                        <br /> and tasty bites.
                    </p>


                </div>
            </section>

            <div className="tm-container tm-main-content">
                {/* Location filters */}
                <form className="tm-filter-panel" onSubmit={handleSearch}>
                    <div className="tm-filter-field">
                        <label htmlFor="tm-country">Country</label>
                        <div className="tm-select-wrap">
                            <Globe size={19} />
                            <select
                                id="tm-country"
                                value={country}
                                onChange={(event) => {
                                    setCountry(event.target.value);
                                    setState("");
                                    setCity("");
                                    setLocality("");
                                }}
                            >
                                <option value="">All Countries</option>
                                {availableCountries.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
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
                                    setLocality("");
                                }}
                            >
                                <option value="">All States</option>
                                {availableStates.map((s) => (
                                    <option key={s} value={s}>
                                        {s}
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
                                onChange={(event) => {
                                    setCity(event.target.value);
                                    setLocality("");
                                }}
                            >
                                <option value="">All Cities</option>
                                {availableCities.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="tm-filter-field">
                        <label htmlFor="tm-locality">Locality / Branch</label>
                        <div className="tm-select-wrap">
                            <MapPin size={19} />
                            <select
                                id="tm-locality"
                                value={locality}
                                onChange={(event) => setLocality(event.target.value)}
                            >
                                <option value="">All Locations</option>
                                {availableLocalities.map((item) => (
                                    <option key={item} value={item}>
                                        {item}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <button type="submit" className="tm-button tm-search-button">
                        Find Cafes <ArrowRight size={18} />
                    </button>
                </form>

                {/* Cafe results */}
                <section className="tm-results" id="tm-centres">
                    <div className="tm-results-heading">
                        <div>
                            <span className="tm-section-label">EXPLORE NEAR YOU</span>
                            <h2>
                                {visibleCafes.length} TeaMax{" "}
                                {visibleCafes.length === 1 ? "Cafe" : "Cafes"}
                                {activeLocationLabel ? ` in ${activeLocationLabel}` : ""}
                            </h2>
                            <p>Find your favourite spot for tea, coffee and good food.</p>
                        </div>

                        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                            {userCoords ? (
                                <span
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 6,
                                        padding: "7px 12px",
                                        borderRadius: 999,
                                        background: "#edf5f0",
                                        color: "#133a27",
                                        border: "1px solid #c8ded1",
                                        fontSize: 12,
                                        fontWeight: 700,
                                    }}
                                >
                                    <Navigation size={13} />
                                    Showing distance from you
                                </span>
                            ) : locationStatus !== "unsupported" ? (
                                <button
                                    type="button"
                                    onClick={requestLocation}
                                    style={{
                                        display: "inline-flex",
                                        alignItems: "center",
                                        gap: 6,
                                        padding: "7px 13px",
                                        borderRadius: 999,
                                        background: "#fff",
                                        color: "#133a27",
                                        border: "1.5px solid #cfd7d2",
                                        fontSize: 12,
                                        fontWeight: 700,
                                        cursor: "pointer",
                                    }}
                                >
                                    <Navigation size={13} />
                                    {locationStatus === "locating" ? "Locating..." : "Show Distance"}
                                </button>
                            ) : null}

                            <label className="tm-sort-field">
                                <span>Sort by</span>
                                <select
                                    value={sortBy}
                                    onChange={(event) => setSortBy(event.target.value)}
                                    aria-label="Sort cafes"
                                >
                                    <option value="nearest">Nearest first</option>
                                    <option value="rating">Highest rated</option>
                                    <option value="name">Name A–Z</option>
                                </select>
                            </label>
                        </div>
                    </div>

                    {visibleCafes.length > 0 ? (
                        <div className="tm-cafe-grid">
                            {visibleCafes.map((cafe) => (
                                <article className="tm-cafe-card" key={cafe.id}>
                                    <div className="tm-cafe-image-wrap">
                                        <img
                                            className="tm-cafe-image"
                                            src={cafe.image || CAFE_IMAGE}
                                            alt={`${cafe.name} interior`}
                                            loading="lazy"
                                        />
                                        <span className="tm-open-badge">
                                            <span />
                                            VIEW OUR CAFE
                                        </span>
                                    </div>

                                    <div className="tm-cafe-body">
                                        <div className="tm-cafe-title-row">
                                            <h3>{cafe.name}</h3>
                                            {cafe.distanceKm != null && (
                                                <span
                                                    className="tm-distance"
                                                    title={cafe.isRoute ? "Driving route distance" : "Approximate distance"}
                                                >
                                                    <Navigation size={13} />
                                                    {formatDistance(cafe.distanceKm)}
                                                    {cafe.durationMin != null
                                                        ? ` · ${formatDuration(cafe.durationMin)}`
                                                        : " away"}
                                                </span>
                                            )}
                                        </div>

                                        <p className="tm-cafe-address">
                                            <MapPin size={18} />
                                            <span>{cafe.address}</span>
                                        </p>

                                        <div className="tm-rating">
                                            <span className="tm-stars" aria-label={`${cafe.rating} out of 5 stars`}>
                                                ★★★★★
                                            </span>
                                            <strong>{cafe.rating.toFixed(1)}</strong>
                                            <span>({cafe.reviews} reviews)</span>
                                        </div>

                                        <div className="tm-cafe-hours">
                                            <Clock3 size={17} />
                                            <span>{cafe.hours}</span>
                                        </div>

                                        <div className="tm-amenities">
                                            <span><Utensils size={16} /> Dine-in</span>
                                            <span><Building2 size={16} /> Takeaway</span>
                                            <span><Navigation size={16} /> Delivery</span>
                                        </div>

                                        <div className="tm-cafe-actions">
                                            <a
                                                className="tm-button tm-directions-button"
                                                href={(cafe as any).mapUrl || (cafe as any).googleMapUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                                                    `${cafe.name}, ${cafe.address}`
                                                )}`}
                                                target="_blank"
                                                rel="noreferrer"
                                            >
                                                <MapPin size={17} />
                                                Directions
                                            </a>

                                            <Link
                                                className="tm-button tm-view-button"
                                                href={`/locations/stores/${String(cafe.slug || "").trim()}/`}
                                            >
                                                View Centre <ArrowRight size={17} />
                                            </Link>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="tm-empty-state">
                            <MapPin size={36} />
                            <h3>No cafes found</h3>
                            <p>Try selecting another location.</p>
                            <button
                                className="tm-button tm-view-button"
                                type="button"
                                onClick={() => {
                                    setCountry("");
                                    setState("");
                                    setCity("");
                                    setLocality("");
                                    setAppliedFilters({
                                        country: "",
                                        state: "",
                                        city: "",
                                        locality: "",
                                    });
                                }}
                            >
                                Show all cafes
                            </button>
                        </div>
                    )}
                </section>



                {/* Bottom call to action */}
                <section className="tm-bottom-cta">
                    <div>
                        <span className="tm-section-label">YOUR NEXT CUP IS CLOSER</span>
                        <h2>There’s a TeaMax Cafe waiting for you.</h2>
                        <p>Find a nearby centre and come say hello.</p>
                    </div>

                    <a href="#tm-centres" className="tm-button tm-cta-button">
                        Explore Centres <ArrowRight size={18} />
                    </a>
                </section>
            </div>
        </main>
    );
}