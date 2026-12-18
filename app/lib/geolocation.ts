"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export interface GeoCoords {
    lat: number;
    lng: number;
}

export interface RouteDistance {
    distanceKm: number;
    durationMin: number | null;
    isRoute: boolean;
}

export type LocationStatus = "idle" | "locating" | "granted" | "denied" | "unsupported";

const STORAGE_KEY = "teamax_user_coords";
const CACHE_TTL_MS = 15 * 60 * 1000;
const OSRM_BASE = "https://router.project-osrm.org";

const singleRouteCache = new Map<string, RouteDistance>();
const batchRouteCache = new Map<string, Record<string, RouteDistance>>();

function isValidCoordPair(lat: number, lng: number): boolean {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
    if (lat === 0 && lng === 0) return false;
    return Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

export function extractCentreCoords(centre: any): GeoCoords | null {
    if (!centre) return null;

    if (centre.latitude != null && centre.longitude != null && centre.latitude !== "" && centre.longitude !== "") {
        const lat = Number(centre.latitude);
        const lng = Number(centre.longitude);
        if (isValidCoordPair(lat, lng)) {
            return { lat, lng };
        }
    }

    const urls = [centre.googleMapUrl, centre.mapUrl].filter(
        (v): v is string => typeof v === "string" && v.trim().length > 0
    );

    for (const rawUrl of urls) {
        const patterns = [
            /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
            /[?&](?:q|ll)=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
            /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
        ];
        for (const regex of patterns) {
            const match = rawUrl.match(regex);
            if (match) {
                const lat = Number(match[1]);
                const lng = Number(match[2]);
                if (isValidCoordPair(lat, lng)) {
                    return { lat, lng };
                }
            }
        }
    }

    return null;
}

export function calculateDistanceKm(from: GeoCoords, to: GeoCoords): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(to.lat - from.lat);
    const dLng = toRad(to.lng - from.lng);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(from.lat)) *
            Math.cos(toRad(to.lat)) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

export function formatDistance(km: number): string {
    if (!Number.isFinite(km) || km < 0) return "";
    if (km < 1) {
        const meters = Math.max(50, Math.round((km * 1000) / 10) * 10);
        return `${meters} m`;
    }
    if (km < 10) {
        return `${km.toFixed(1)} km`;
    }
    return `${Math.round(km)} km`;
}

export function formatDuration(minutes: number): string {
    if (!Number.isFinite(minutes) || minutes <= 0) return "";
    if (minutes < 60) {
        return `${Math.max(1, Math.round(minutes))} min`;
    }
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    return mins > 0 ? `${hrs} hr ${mins} min` : `${hrs} hr`;
}

function createTimedSignal(timeoutMs: number, externalSignal?: AbortSignal) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
        if (externalSignal.aborted) controller.abort();
        else externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
    return {
        signal: controller.signal,
        cleanup: () => {
            clearTimeout(timer);
            externalSignal?.removeEventListener("abort", onExternalAbort);
        },
    };
}

export async function fetchRoadRouteDistance(
    from: GeoCoords,
    to: GeoCoords,
    signal?: AbortSignal
): Promise<RouteDistance | null> {
    const { signal: timedSignal, cleanup } = createTimedSignal(5000, signal);
    try {
        const url = `${OSRM_BASE}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=false`;
        const res = await fetch(url, { signal: timedSignal });
        if (!res.ok) return null;
        const json = await res.json();
        const route = json?.routes?.[0];
        if (typeof route?.distance === "number" && Number.isFinite(route.distance)) {
            return {
                distanceKm: route.distance / 1000,
                durationMin:
                    typeof route.duration === "number" && Number.isFinite(route.duration)
                        ? route.duration / 60
                        : null,
                isRoute: true,
            };
        }
        return null;
    } catch {
        return null;
    } finally {
        cleanup();
    }
}

export async function fetchRoadDistanceBatch(
    from: GeoCoords,
    destinations: Array<{ id: string; coords: GeoCoords }>,
    signal?: AbortSignal
): Promise<Record<string, RouteDistance>> {
    const batch = destinations.slice(0, 40);
    if (batch.length === 0) return {};

    const { signal: timedSignal, cleanup } = createTimedSignal(6000, signal);
    try {
        const coordsParam = [
            `${from.lng},${from.lat}`,
            ...batch.map((d) => `${d.coords.lng},${d.coords.lat}`),
        ].join(";");
        const url = `${OSRM_BASE}/table/v1/driving/${coordsParam}?sources=0&annotations=distance,duration`;
        const res = await fetch(url, { signal: timedSignal });
        if (!res.ok) return {};
        const json = await res.json();
        const distances: Array<number | null> = json?.distances?.[0] || [];
        const durations: Array<number | null> = json?.durations?.[0] || [];
        const result: Record<string, RouteDistance> = {};

        batch.forEach((dest, i) => {
            const distM = distances[i + 1];
            const durS = durations[i + 1];
            if (typeof distM === "number" && Number.isFinite(distM)) {
                result[dest.id] = {
                    distanceKm: distM / 1000,
                    durationMin: typeof durS === "number" && Number.isFinite(durS) ? durS / 60 : null,
                    isRoute: true,
                };
            }
        });

        return result;
    } catch {
        return {};
    } finally {
        cleanup();
    }
}

export function useRoadRouteDistance(
    from: GeoCoords | null,
    to: GeoCoords | null
): RouteDistance | null {
    const cacheKey =
        from && to
            ? `${from.lat.toFixed(3)},${from.lng.toFixed(3)}->${to.lat.toFixed(3)},${to.lng.toFixed(3)}`
            : "";

    const [routeResult, setRouteResult] = useState<RouteDistance | null>(() =>
        cacheKey ? singleRouteCache.get(cacheKey) || null : null
    );

    useEffect(() => {
        if (!from || !to || !cacheKey) {
            setRouteResult(null);
            return;
        }

        const cached = singleRouteCache.get(cacheKey);
        if (cached) {
            setRouteResult(cached);
            return;
        }

        const controller = new AbortController();
        fetchRoadRouteDistance(from, to, controller.signal).then((res) => {
            if (!controller.signal.aborted && res) {
                singleRouteCache.set(cacheKey, res);
                setRouteResult(res);
            }
        });

        return () => controller.abort();
    }, [cacheKey, from, to]);

    return useMemo(() => {
        if (!from || !to) return null;
        if (routeResult) return routeResult;
        return {
            distanceKm: calculateDistanceKm(from, to),
            durationMin: null,
            isRoute: false,
        };
    }, [from, to, routeResult]);
}

export function useBatchRoadDistances(
    from: GeoCoords | null,
    items: Array<{ id: string; coords: GeoCoords | null }>
): Record<string, RouteDistance> {
    const nearestBatch = useMemo(() => {
        if (!from) return [];
        return items
            .filter((item): item is { id: string; coords: GeoCoords } => Boolean(item.coords))
            .map((item) => ({
                ...item,
                approxKm: calculateDistanceKm(from, item.coords),
            }))
            .sort((a, b) => a.approxKm - b.approxKm)
            .slice(0, 40);
    }, [from, items]);

    const batchKey = useMemo(() => {
        if (!from || nearestBatch.length === 0) return "";
        const ids = nearestBatch
            .map((d) => `${d.id}:${d.coords.lat.toFixed(3)},${d.coords.lng.toFixed(3)}`)
            .sort()
            .join("|");
        return `${from.lat.toFixed(3)},${from.lng.toFixed(3)}::${ids}`;
    }, [from, nearestBatch]);

    const [roadMap, setRoadMap] = useState<Record<string, RouteDistance>>(() =>
        batchKey ? batchRouteCache.get(batchKey) || {} : {}
    );

    useEffect(() => {
        if (!from || !batchKey || nearestBatch.length === 0) {
            setRoadMap({});
            return;
        }

        const cached = batchRouteCache.get(batchKey);
        if (cached) {
            setRoadMap(cached);
            return;
        }

        const controller = new AbortController();
        fetchRoadDistanceBatch(from, nearestBatch, controller.signal).then((res) => {
            if (!controller.signal.aborted && Object.keys(res).length > 0) {
                batchRouteCache.set(batchKey, res);
                setRoadMap(res);
            }
        });

        return () => controller.abort();
    }, [batchKey, from, nearestBatch]);

    return roadMap;
}

export function useUserLocation() {
    const [coords, setCoords] = useState<GeoCoords | null>(null);
    const [status, setStatus] = useState<LocationStatus>("idle");

    const requestLocation = useCallback(() => {
        if (typeof window === "undefined" || typeof navigator === "undefined" || !("geolocation" in navigator)) {
            setStatus("unsupported");
            return;
        }

        setStatus("locating");
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const next: GeoCoords = {
                    lat: pos.coords.latitude,
                    lng: pos.coords.longitude,
                };
                if (isValidCoordPair(next.lat, next.lng)) {
                    setCoords(next);
                    setStatus("granted");
                    try {
                        window.sessionStorage.setItem(
                            STORAGE_KEY,
                            JSON.stringify({ lat: next.lat, lng: next.lng, ts: Date.now() })
                        );
                    } catch {
                        // Ignore sessionStorage quota/privacy errors
                    }
                } else {
                    setStatus("denied");
                }
            },
            () => {
                setStatus("denied");
            },
            { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
        );
    }, []);

    useEffect(() => {
        if (typeof window === "undefined") return;

        try {
            const raw = window.sessionStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (
                    parsed &&
                    typeof parsed.ts === "number" &&
                    Date.now() - parsed.ts < CACHE_TTL_MS &&
                    isValidCoordPair(Number(parsed.lat), Number(parsed.lng))
                ) {
                    setCoords({ lat: Number(parsed.lat), lng: Number(parsed.lng) });
                    setStatus("granted");
                    return;
                }
            }
        } catch {
            // Ignore malformed cache
        }

        requestLocation();
    }, [requestLocation]);

    return { coords, status, requestLocation };
}
