"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
    ArrowLeft,
    CheckCircle2,
    Coffee,
    Layers,
    MapPin,
    Minus,
    Phone,
    Plus,
    QrCode,
    Search,
    Share2,
    ShoppingBag,
    UtensilsCrossed,
    X,
} from "lucide-react";
import {
    CentrePosMenuItem,
    CentrePosMenuResponse,
    getCentreBySlugOrId,
    getCentrePosMenu,
    placeCentreOnlineOrder,
} from "../../lib/api";

interface OnlineOrderClientProps {
    slug: string;
    initialCentre: any;
    initialPosMenu: CentrePosMenuResponse | null;
}

interface OrderConfirmation {
    orderNumber: string;
    orderType: string;
    subtotal: number;
    tax: number;
    total: number;
    itemCount: number;
    cafeName: string;
    items: Array<{ serviceName: string; qty: number; lineTotal: number | string }>;
}

export function OnlineOrderClient({
    slug,
    initialCentre,
    initialPosMenu,
}: OnlineOrderClientProps) {
    const searchParams = useSearchParams();
    const qrTableParam = (searchParams?.get("table") || "").trim();
    const initialCategoryParam = (searchParams?.get("category") || "").trim();

    const [centre, setCentre] = useState<any>(initialCentre);
    const [posMenu, setPosMenu] = useState<CentrePosMenuResponse | null>(initialPosMenu);
    const [loadingMenu, setLoadingMenu] = useState<boolean>(!initialPosMenu);

    const [selectedCategory, setSelectedCategory] = useState<string>(initialCategoryParam);
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [cart, setCart] = useState<Record<string, number>>({});
    const [orderType, setOrderType] = useState<"TAKEAWAY" | "DINE_IN">(
        qrTableParam ? "DINE_IN" : "TAKEAWAY"
    );
    const [tableNumber, setTableNumber] = useState<string>(qrTableParam);
    const [customerName, setCustomerName] = useState<string>("");
    const [customerPhone, setCustomerPhone] = useState<string>("");
    const [customerEmail, setCustomerEmail] = useState<string>("");
    const [notes, setNotes] = useState<string>("");
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [copiedLink, setCopiedLink] = useState<boolean>(false);
    const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

    useEffect(() => {
        let active = true;
        async function refreshData() {
            try {
                const [cRes, mRes] = await Promise.allSettled([
                    getCentreBySlugOrId(slug),
                    getCentrePosMenu(slug),
                ]);
                if (!active) return;
                if (cRes.status === "fulfilled" && cRes.value) setCentre(cRes.value);
                if (mRes.status === "fulfilled" && mRes.value) setPosMenu(mRes.value);
            } finally {
                if (active) setLoadingMenu(false);
            }
        }
        refreshData();
        return () => {
            active = false;
        };
    }, [slug]);

    const items: CentrePosMenuItem[] = useMemo(() => posMenu?.items || [], [posMenu]);
    const categories = useMemo(() => posMenu?.categories || [], [posMenu]);

    const itemMap = useMemo(() => {
        const map = new Map<string, CentrePosMenuItem>();
        for (const item of items) map.set(item.id, item);
        return map;
    }, [items]);

    const filteredItems = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return items.filter((item) => {
            if (selectedCategory && item.categoryId !== selectedCategory) return false;
            if (!q) return true;
            return (
                item.name.toLowerCase().includes(q) ||
                item.categoryName.toLowerCase().includes(q) ||
                (item.description || "").toLowerCase().includes(q)
            );
        });
    }, [items, selectedCategory, searchQuery]);

    const selectedEntries = useMemo(() => {
        const list: Array<{ item: CentrePosMenuItem; qty: number }> = [];
        for (const [id, qty] of Object.entries(cart)) {
            if (qty > 0) {
                const found = itemMap.get(id);
                if (found) list.push({ item: found, qty });
            }
        }
        return list;
    }, [cart, itemMap]);

    const totals = useMemo(() => {
        let totalQty = 0;
        let subtotal = 0;
        let tax = 0;
        for (const { item, qty } of selectedEntries) {
            const lineSub = Number(item.price || 0) * qty;
            const lineTax = (lineSub * Number(item.taxRate || 0)) / 100;
            totalQty += qty;
            subtotal += lineSub;
            tax += lineTax;
        }
        return {
            totalQty,
            subtotal: Number(subtotal.toFixed(2)),
            tax: Number(tax.toFixed(2)),
            total: Number((subtotal + tax).toFixed(2)),
        };
    }, [selectedEntries]);

    const centreName = centre?.name || posMenu?.cafe?.name || "TeaMax Cafe";
    const centreCity = [centre?.locality, centre?.city].filter(Boolean).join(", ");
    const canPlacePosOrder = Boolean(posMenu?.canPlacePosOrder);
    const outletSlug = (centre?.slug || slug).trim();

    const setItemQty = (itemId: string, nextQty: number) => {
        setError("");
        setCart((prev) => {
            if (nextQty <= 0) {
                const copy = { ...prev };
                delete copy[itemId];
                return copy;
            }
            return { ...prev, [itemId]: Math.min(99, nextQty) };
        });
    };

    const handleShareLink = async () => {
        if (typeof window === "undefined") return;
        const shareUrl = window.location.href;
        try {
            if (navigator.share) {
                await navigator.share({
                    title: `Order Online from ${centreName}`,
                    text: `Order freshly brewed chai, coffee & snacks from ${centreName}!`,
                    url: shareUrl,
                });
                return;
            }
        } catch {
            // Fallback to clipboard
        }
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2500);
        } catch {
            // Ignore clipboard errors
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        if (selectedEntries.length === 0) {
            setError("Please select at least one menu item to order.");
            return;
        }
        if (customerName.trim().length < 2) {
            setError("Please enter your full name.");
            return;
        }
        const phoneDigits = customerPhone.replace(/\D/g, "");
        if (phoneDigits.length < 10 || phoneDigits.length > 15) {
            setError("Please enter a valid 10-digit mobile number.");
            return;
        }

        const combinedNotes = [
            orderType === "DINE_IN" && tableNumber.trim() ? `Table ${tableNumber.trim()}` : "",
            notes.trim(),
        ]
            .filter(Boolean)
            .join(" | ");

        if (!canPlacePosOrder) {
            const rawWhatsapp = centre?.whatsappNumber || centre?.contactNumber || "+919876543210";
            const cleanWa = String(rawWhatsapp).replace(/[^0-9]/g, "");
            const lines = [
                `Hello ${centreName}, I would like to place an Online Order:`,
                `Order Type: ${orderType === "DINE_IN" ? "Dine-In" : "Takeaway / Pickup"}${
                    orderType === "DINE_IN" && tableNumber.trim() ? ` (Table ${tableNumber.trim()})` : ""
                }`,
                ...selectedEntries.map(
                    ({ item, qty }) => `• ${item.name} ×${qty} — ₹${Math.round(item.price * qty)}`
                ),
                `Est. Total: ₹${Math.round(totals.total)}`,
                `Name: ${customerName.trim()}`,
                `Mobile: ${customerPhone.trim()}`,
                customerEmail.trim() ? `Email: ${customerEmail.trim()}` : "",
                notes.trim() ? `Notes: ${notes.trim()}` : "",
            ].filter(Boolean);
            window.open(
                `https://wa.me/${cleanWa}?text=${encodeURIComponent(lines.join("\n"))}`,
                "_blank",
                "noopener,noreferrer"
            );
            return;
        }

        setSubmitting(true);
        try {
            const result = await placeCentreOnlineOrder(outletSlug, {
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                customerEmail: customerEmail.trim() || undefined,
                orderType,
                notes: combinedNotes || undefined,
                items: selectedEntries.map(({ item, qty }) => ({
                    serviceId: item.id,
                    qty,
                })),
            });
            setConfirmation(result);
            setCart({});
            window.scrollTo({ top: 0, behavior: "smooth" });
        } catch (err: any) {
            setError(err?.message || "Could not place your order. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    const scrollToCheckout = () => {
        const el = document.getElementById("tmo-checkout-panel");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    };

    return (
        <main className="tmo-page">
            {/* Forest Green Cafe Banner */}
            <section className="tmo-hero">
                <div className="tmo-container tmo-hero-inner">
                    <div className="tmo-hero-left">
                        <div className="tmo-hero-top-links">
                            <Link
                                href={`/locations/stores/${encodeURIComponent(outletSlug)}/`}
                                className="tmo-back-link"
                            >
                                <ArrowLeft size={15} /> Back to Outlet
                            </Link>
                            {qrTableParam && (
                                <span className="tmo-table-pill">
                                    <QrCode size={14} /> Table {qrTableParam} · Dine-In
                                </span>
                            )}
                        </div>
                        <div className="tmo-eyebrow">
                            {centreName.toUpperCase()} · ONLINE ORDER
                        </div>
                        <h1>Order Your Favourites</h1>
                        <div className="tmo-hero-meta">
                            {centreCity && (
                                <span>
                                    <MapPin size={14} /> {centreCity}
                                </span>
                            )}
                            {centre?.contactNumber && (
                                <a href={`tel:${String(centre.contactNumber).replace(/\s+/g, "")}`}>
                                    <Phone size={14} /> {centre.contactNumber}
                                </a>
                            )}
                        </div>
                    </div>

                    <div className="tmo-hero-right">
                        <button
                            type="button"
                            className="tmo-share-btn"
                            onClick={handleShareLink}
                        >
                            <Share2 size={15} />
                            {copiedLink ? "Link Copied!" : "Share Menu Link"}
                        </button>
                    </div>
                </div>
            </section>

            {/* Main Content */}
            <div className="tmo-container tmo-main">
                {confirmation ? (
                    <section className="tmo-confirmation-card">
                        <div className="tmo-success-badge">
                            <CheckCircle2 size={42} />
                        </div>
                        <h2>Order Confirmed!</h2>
                        <p className="tmo-conf-sub">
                            Thank you, <strong>{customerName.trim() || "Guest"}</strong>! Your{" "}
                            <strong>{confirmation.orderType}</strong>
                            {orderType === "DINE_IN" && tableNumber.trim()
                                ? ` (Table ${tableNumber.trim()})`
                                : ""}{" "}
                            order has been received by{" "}
                            <strong>{confirmation.cafeName || centreName}</strong>.
                        </p>

                        <div className="tmo-receipt">
                            <div className="tmo-receipt-row">
                                <span>Order Number</span>
                                <strong>{confirmation.orderNumber}</strong>
                            </div>
                            <div className="tmo-receipt-row">
                                <span>Order Type</span>
                                <strong>
                                    {confirmation.orderType}
                                    {orderType === "DINE_IN" && tableNumber.trim()
                                        ? ` · Table ${tableNumber.trim()}`
                                        : ""}
                                </strong>
                            </div>
                            <div className="tmo-receipt-divider" />
                            {(confirmation.items || []).map((line, i) => (
                                <div className="tmo-receipt-row" key={`${line.serviceName}-${i}`}>
                                    <span>
                                        {line.serviceName} ×{line.qty}
                                    </span>
                                    <strong>₹{Number(line.lineTotal || 0).toFixed(0)}</strong>
                                </div>
                            ))}
                            <div className="tmo-receipt-divider" />
                            <div className="tmo-receipt-row tmo-receipt-total">
                                <span>Total Amount</span>
                                <strong>₹{Number(confirmation.total || 0).toFixed(0)}</strong>
                            </div>
                        </div>

                        <div className="tmo-conf-actions">
                            <button
                                type="button"
                                className="tmo-btn-primary"
                                onClick={() => {
                                    setConfirmation(null);
                                    setNotes("");
                                }}
                            >
                                Order More Items
                            </button>
                            <Link
                                href={`/locations/stores/${encodeURIComponent(outletSlug)}/`}
                                className="tmo-btn-secondary"
                            >
                                Back to {centreName}
                            </Link>
                        </div>
                    </section>
                ) : (
                    <div className="tmo-layout">
                        {/* LEFT: Menu Catalog */}
                        <section className="tmo-menu-col">
                            {/* Category Dropdown + Search Bar */}
                            <div className="tmo-filters-bar">
                                <div className="tmo-field">
                                    <label className="tmo-label">
                                        <Layers size={14} /> SELECT CATEGORY
                                    </label>
                                    <select
                                        className="tmo-input tmo-select"
                                        value={selectedCategory}
                                        onChange={(e) => setSelectedCategory(e.target.value)}
                                    >
                                        <option value="">All Categories ({items.length})</option>
                                        {categories.map((cat) => (
                                            <option key={cat.id} value={cat.id}>
                                                {cat.name} ({cat.itemCount})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="tmo-field">
                                    <label className="tmo-label">
                                        <Search size={14} /> SEARCH MENU
                                    </label>
                                    <input
                                        type="text"
                                        className="tmo-input"
                                        placeholder="e.g. Masala Chai, Cold Coffee, Sandwich..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* Quick Category Pills */}
                            {categories.length > 0 && (
                                <div className="tmo-cat-pills">
                                    <button
                                        type="button"
                                        className={`tmo-cat-pill ${selectedCategory === "" ? "active" : ""}`}
                                        onClick={() => setSelectedCategory("")}
                                    >
                                        All ({items.length})
                                    </button>
                                    {categories.map((cat) => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            className={`tmo-cat-pill ${selectedCategory === cat.id ? "active" : ""}`}
                                            onClick={() => setSelectedCategory(cat.id)}
                                        >
                                            {cat.name} ({cat.itemCount})
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Selected Chips */}
                            <div className="tmo-section-head">
                                <div className="tmo-label">
                                    <Coffee size={14} /> SELECT MENU ITEMS * ({totals.totalQty} CHOSEN · SHOWING{" "}
                                    {filteredItems.length})
                                </div>
                            </div>

                            {selectedEntries.length > 0 && (
                                <div className="tmo-selected-chips">
                                    {selectedEntries.map(({ item, qty }) => (
                                        <span className="tmo-chip" key={item.id}>
                                            <span>
                                                {item.name} {qty > 1 ? `×${qty}` : ""}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() => setItemQty(item.id, 0)}
                                                aria-label={`Remove ${item.name}`}
                                            >
                                                <X size={13} />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}

                            {/* Menu Grid */}
                            {loadingMenu ? (
                                <div className="tmo-empty">Loading live cafe menu...</div>
                            ) : filteredItems.length === 0 ? (
                                <div className="tmo-empty">
                                    No menu items found. Try selecting &quot;All Categories&quot; or clearing your search.
                                </div>
                            ) : (
                                <div className="tmo-menu-grid">
                                    {filteredItems.map((item) => {
                                        const qty = cart[item.id] || 0;
                                        const isSelected = qty > 0;
                                        return (
                                            <div
                                                key={item.id}
                                                role="button"
                                                tabIndex={0}
                                                className={`tmo-item-card ${isSelected ? "selected" : ""}`}
                                                onClick={() => {
                                                    if (!isSelected) setItemQty(item.id, 1);
                                                }}
                                                onKeyDown={(e) => {
                                                    if ((e.key === "Enter" || e.key === " ") && !isSelected) {
                                                        e.preventDefault();
                                                        setItemQty(item.id, 1);
                                                    }
                                                }}
                                            >
                                                {item.imageUrl && (
                                                    <img
                                                        src={item.imageUrl}
                                                        alt={item.name}
                                                        className="tmo-item-thumb"
                                                        loading="lazy"
                                                    />
                                                )}
                                                <div className="tmo-item-info">
                                                    <div className="tmo-item-name">{item.name}</div>
                                                    <div className="tmo-item-meta">
                                                        <strong>₹{Math.round(Number(item.price || 0))}</strong>
                                                        {item.prepTimeMin > 0 ? ` · ${item.prepTimeMin} min` : ""}
                                                        {` · ${item.categoryName}`}
                                                    </div>
                                                    {item.description && (
                                                        <p className="tmo-item-desc">{item.description}</p>
                                                    )}
                                                </div>

                                                <div
                                                    className="tmo-item-action"
                                                    onClick={(e) => e.stopPropagation()}
                                                >
                                                    {isSelected ? (
                                                        <div className="tmo-qty-stepper">
                                                            <button
                                                                type="button"
                                                                aria-label={`Decrease ${item.name}`}
                                                                onClick={() => setItemQty(item.id, qty - 1)}
                                                            >
                                                                <Minus size={13} />
                                                            </button>
                                                            <span>{qty}</span>
                                                            <button
                                                                type="button"
                                                                aria-label={`Increase ${item.name}`}
                                                                onClick={() => setItemQty(item.id, qty + 1)}
                                                            >
                                                                <Plus size={13} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            className="tmo-add-btn"
                                                            onClick={() => setItemQty(item.id, 1)}
                                                        >
                                                            + Add
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </section>

                        {/* RIGHT: Sticky Checkout Panel */}
                        <aside className="tmo-checkout-col" id="tmo-checkout-panel">
                            <form className="tmo-checkout-card" onSubmit={handleSubmit}>
                                <div className="tmo-checkout-head">
                                    <h3>
                                        <ShoppingBag size={18} /> Your Order
                                    </h3>
                                    <span className="tmo-count-pill">
                                        {totals.totalQty} item{totals.totalQty === 1 ? "" : "s"}
                                    </span>
                                </div>

                                {/* Order Type */}
                                <div className="tmo-order-type-box">
                                    <button
                                        type="button"
                                        className={`tmo-type-tab ${orderType === "DINE_IN" ? "active" : ""}`}
                                        onClick={() => setOrderType("DINE_IN")}
                                    >
                                        <UtensilsCrossed size={14} /> Dine-In (At Table)
                                    </button>
                                    <button
                                        type="button"
                                        className={`tmo-type-tab ${orderType === "TAKEAWAY" ? "active" : ""}`}
                                        onClick={() => setOrderType("TAKEAWAY")}
                                    >
                                        <ShoppingBag size={14} /> Takeaway / Pickup
                                    </button>
                                </div>

                                {orderType === "DINE_IN" && (
                                    <div className="tmo-field">
                                        <label className="tmo-label">TABLE NUMBER (OPTIONAL)</label>
                                        <input
                                            type="text"
                                            className="tmo-input"
                                            placeholder="e.g. 4 or Outdoor 2"
                                            value={tableNumber}
                                            onChange={(e) => setTableNumber(e.target.value)}
                                        />
                                    </div>
                                )}

                                {/* Cart Summary */}
                                {selectedEntries.length > 0 ? (
                                    <div className="tmo-cart-list">
                                        {selectedEntries.map(({ item, qty }) => (
                                            <div className="tmo-cart-row" key={item.id}>
                                                <div className="tmo-cart-row-name">
                                                    <span>{item.name}</span>
                                                    <small>₹{Math.round(item.price)} × {qty}</small>
                                                </div>
                                                <div className="tmo-cart-row-right">
                                                    <strong>₹{Math.round(item.price * qty)}</strong>
                                                    <button
                                                        type="button"
                                                        className="tmo-cart-remove"
                                                        onClick={() => setItemQty(item.id, 0)}
                                                        aria-label={`Remove ${item.name}`}
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="tmo-cart-empty">
                                        Tap any menu item on the left to start your order.
                                    </div>
                                )}

                                {/* Customer Info (NO Date / Time) */}
                                <div className="tmo-customer-fields">
                                    <div className="tmo-field">
                                        <label className="tmo-label">FULL NAME *</label>
                                        <input
                                            type="text"
                                            required
                                            className="tmo-input"
                                            placeholder="Your name"
                                            value={customerName}
                                            onChange={(e) => setCustomerName(e.target.value)}
                                        />
                                    </div>

                                    <div className="tmo-field">
                                        <label className="tmo-label">MOBILE NUMBER *</label>
                                        <input
                                            type="tel"
                                            required
                                            className="tmo-input"
                                            placeholder="+91 9876543210"
                                            value={customerPhone}
                                            onChange={(e) => setCustomerPhone(e.target.value)}
                                        />
                                    </div>

                                    <div className="tmo-field">
                                        <label className="tmo-label">EMAIL (OPTIONAL)</label>
                                        <input
                                            type="email"
                                            className="tmo-input"
                                            placeholder="you@example.com"
                                            value={customerEmail}
                                            onChange={(e) => setCustomerEmail(e.target.value)}
                                        />
                                    </div>

                                    <div className="tmo-field">
                                        <label className="tmo-label">NOTES (OPTIONAL)</label>
                                        <input
                                            type="text"
                                            className="tmo-input"
                                            placeholder="Less sugar, extra hot, any request..."
                                            value={notes}
                                            onChange={(e) => setNotes(e.target.value)}
                                        />
                                    </div>
                                </div>

                                {error && <div className="tmo-error">{error}</div>}

                                {/* Totals & Submit */}
                                <div className="tmo-checkout-footer">
                                    <div className="tmo-totals-row">
                                        <span>
                                            Est. Total
                                            {totals.tax > 0 ? ` (incl. ₹${Math.round(totals.tax)} tax)` : ""}
                                        </span>
                                        <strong>₹{Math.round(totals.total)}</strong>
                                    </div>

                                    <button
                                        type="submit"
                                        className="tmo-btn-primary tmo-submit-full"
                                        disabled={submitting}
                                    >
                                        {submitting ? "Placing Order..." : "Place Order"}
                                    </button>
                                </div>
                            </form>
                        </aside>
                    </div>
                )}
            </div>

            {/* Mobile Floating Cart Bar */}
            {!confirmation && totals.totalQty > 0 && (
                <div className="tmo-mobile-cart-bar">
                    <div>
                        <strong>₹{Math.round(totals.total)}</strong>
                        <span>
                            {totals.totalQty} item{totals.totalQty === 1 ? "" : "s"}
                        </span>
                    </div>
                    <button type="button" onClick={scrollToCheckout}>
                        Review & Order →
                    </button>
                </div>
            )}
        </main>
    );
}
