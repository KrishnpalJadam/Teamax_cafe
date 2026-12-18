"use client";

import { useCallback, useEffect, useState } from "react";

export interface GeoCoords {
    lat: number;
    lng: number;
}

export type LocationStatus = "idle" | "locating" | "granted" | "denied" | "unsupported";

const STORAGE_KEY = "teamax_user_coords";
const CACHE_TTL_MS = 15 * 60 * 1000;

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
