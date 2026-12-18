"use client";

import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Coffee, Layers, Minus, Plus, Search, ShoppingBag, X } from "lucide-react";
import { CentrePosMenuItem, CentrePosMenuResponse, placeCentreOnlineOrder } from "../../lib/api";

interface OnlineOrderModalProps {
    isOpen: boolean;
    onClose: () => void;
    centre: any;
    slugOrId: string;
    posMenu: CentrePosMenuResponse | null;
    loadingMenu: boolean;
    initialCategoryId?: string;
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

export function OnlineOrderModal({
    isOpen,
    onClose,
    centre,
    slugOrId,
    posMenu,
    loadingMenu,
    initialCategoryId = "",
}: OnlineOrderModalProps) {
    const [selectedCategory, setSelectedCategory] = useState<string>("");
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [cart, setCart] = useState<Record<string, number>>({});
    const [orderType, setOrderType] = useState<"TAKEAWAY" | "DINE_IN">("TAKEAWAY");
    const [customerName, setCustomerName] = useState<string>("");
    const [customerPhone, setCustomerPhone] = useState<string>("");
    const [customerEmail, setCustomerEmail] = useState<string>("");
    const [notes, setNotes] = useState<string>("");
    const [submitting, setSubmitting] = useState<boolean>(false);
    const [error, setError] = useState<string>("");
    const [confirmation, setConfirmation] = useState<OrderConfirmation | null>(null);

    useEffect(() => {
        if (!isOpen) return;
        setSelectedCategory(initialCategoryId || "");
        setError("");
    }, [isOpen, initialCategoryId]);

    useEffect(() => {
        if (!isOpen) return;
        const prevOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => {
            document.body.style.overflow = prevOverflow;
            window.removeEventListener("keydown", onKeyDown);
        };
    }, [isOpen, onClose]);

    const items: CentrePosMenuItem[] = useMemo(() => posMenu?.items || [], [posMenu]);
    const categories = useMemo(() => posMenu?.categories || [], [posMenu]);

    const itemMap = useMemo(() => {
        const map = new Map<string, CentrePosMenuItem>();
        for (const item of items) {
            map.set(item.id, item);
        }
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

    if (!isOpen) return null;

    const centreName = centre?.name || posMenu?.cafe?.name || "TeaMax Cafe";
    const canPlacePosOrder = Boolean(posMenu?.canPlacePosOrder);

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

    const handleCardClick = (itemId: string) => {
        const currentQty = cart[itemId] || 0;
        if (currentQty === 0) {
            setItemQty(itemId, 1);
        }
    };

    const handleResetOrder = () => {
        setCart({});
        setNotes("");
        setConfirmation(null);
        setError("");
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

        if (!canPlacePosOrder) {
            const rawWhatsapp = centre?.whatsappNumber || centre?.contactNumber || "+919876543210";
            const cleanWa = String(rawWhatsapp).replace(/[^0-9]/g, "");
            const lines = [
                `Hello ${centreName}, I would like to place an Online Order:`,
                `Order Type: ${orderType === "DINE_IN" ? "Dine-In" : "Takeaway / Pickup"}`,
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
            onClose();
            return;
        }

        setSubmitting(true);
        try {
            const result = await placeCentreOnlineOrder(centre?.slug || slugOrId, {
                customerName: customerName.trim(),
                customerPhone: customerPhone.trim(),
                customerEmail: customerEmail.trim() || undefined,
                orderType,
                notes: notes.trim() || undefined,
                items: selectedEntries.map(({ item, qty }) => ({
                    serviceId: item.id,
                    qty,
                })),
            });
            setConfirmation(result);
            setCart({});
        } catch (err: any) {
            setError(err?.message || "Could not place your order. Please try again.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div
            className="tm-order-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tm-order-modal-title"
            onClick={onClose}
        >
            <div className="tm-order-modal" onClick={(e) => e.stopPropagation()}>
                <div className="tm-order-header">
                    <div>
                        <div className="tm-order-eyebrow">
                            {centreName.toUpperCase()} · ONLINE ORDER
                        </div>
                        <h2 id="tm-order-modal-title">
                            {confirmation ? "Order Confirmed" : "Order Your Favourites"}
                        </h2>
                    </div>
                    <button
                        type="button"
                        className="tm-order-close"
                        onClick={onClose}
                        aria-label="Close online order modal"
                    >
                        <X size={20} />
                    </button>
                </div>

                {confirmation ? (
                    <div className="tm-order-confirmation">
                        <div className="tm-order-success-badge">
                            <CheckCircle2 size={38} />
                        </div>
                        <h3>Thank you, {customerName.trim() || "Guest"}!</h3>
                        <p>
                            Your <strong>{confirmation.orderType}</strong> order has been sent to{" "}
                            <strong>{confirmation.cafeName || centreName}</strong>.
                        </p>
                        <div className="tm-order-receipt-card">
                            <div className="tm-order-receipt-row">
                                <span>Order Number</span>
                                <strong>{confirmation.orderNumber}</strong>
                            </div>
                            <div className="tm-order-receipt-row">
                                <span>Order Type</span>
                                <strong>{confirmation.orderType}</strong>
                            </div>
                            <div className="tm-order-receipt-divider" />
                            {(confirmation.items || []).map((line, i) => (
                                <div className="tm-order-receipt-row" key={`${line.serviceName}-${i}`}>
                                    <span>
                                        {line.serviceName} ×{line.qty}
                                    </span>
                                    <strong>₹{Number(line.lineTotal || 0).toFixed(0)}</strong>
                                </div>
                            ))}
                            <div className="tm-order-receipt-divider" />
                            <div className="tm-order-receipt-row tm-order-receipt-total">
                                <span>Total Amount</span>
                                <strong>₹{Number(confirmation.total || 0).toFixed(0)}</strong>
                            </div>
                        </div>
                        <div className="tm-order-confirmation-actions">
                            <button
                                type="button"
                                className="tm-order-btn-secondary"
                                onClick={handleResetOrder}
                            >
                                Place Another Order
                            </button>
                            <button
                                type="button"
                                className="tm-order-submit-btn"
                                onClick={onClose}
                            >
                                Done
                            </button>
                        </div>
                    </div>
                ) : (
                    <form className="tm-order-form" onSubmit={handleSubmit}>
                        <div className="tm-order-body">
                            {/* Category & Search Row */}
                            <div className="tm-order-filters-row">
                                <div className="tm-order-field">
                                    <label className="tm-order-label">
                                        <Layers size={14} /> SELECT CATEGORY
                                    </label>
                                    <select
                                        className="tm-order-input tm-order-select"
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

                                <div className="tm-order-field">
                                    <label className="tm-order-label">
                                        <Search size={14} /> SEARCH MENU
                                    </label>
                                    <input
                                        type="text"
                                        className="tm-order-input"
                                        placeholder="e.g. Masala Chai, Cold Coffee, Sandwich..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                    />
                                </div>
                            </div>

                            {/* Selected Items Pills + Grid */}
                            <div className="tm-order-section">
                                <div className="tm-order-label" style={{ marginBottom: 10 }}>
                                    <Coffee size={14} /> SELECT MENU ITEMS * ({totals.totalQty} CHOSEN · SHOWING{" "}
                                    {filteredItems.length})
                                </div>

                                {selectedEntries.length > 0 && (
                                    <div className="tm-order-selected-pills">
                                        {selectedEntries.map(({ item, qty }) => (
                                            <span className="tm-order-chip" key={item.id}>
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

                                {loadingMenu ? (
                                    <div className="tm-order-empty">Loading live cafe menu...</div>
                                ) : filteredItems.length === 0 ? (
                                    <div className="tm-order-empty">
                                        No menu items match your filter. Try selecting &quot;All Categories&quot; or clearing search.
                                    </div>
                                ) : (
                                    <div className="tm-order-grid">
                                        {filteredItems.map((item) => {
                                            const qty = cart[item.id] || 0;
                                            const isSelected = qty > 0;
                                            return (
                                                <div
                                                    key={item.id}
                                                    role="button"
                                                    tabIndex={0}
                                                    className={`tm-order-card ${isSelected ? "selected" : ""}`}
                                                    onClick={() => handleCardClick(item.id)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === "Enter" || e.key === " ") {
                                                            e.preventDefault();
                                                            handleCardClick(item.id);
                                                        }
                                                    }}
                                                >
                                                    <div className="tm-order-card-main">
                                                        <div className="tm-order-card-title">{item.name}</div>
                                                        <div className="tm-order-card-meta">
                                                            ₹{Math.round(Number(item.price || 0))}
                                                            {item.prepTimeMin > 0 ? ` · ${item.prepTimeMin} min` : ""}
                                                            {` · ${item.categoryName}`}
                                                        </div>
                                                    </div>

                                                    {isSelected && (
                                                        <div
                                                            className="tm-order-qty-stepper"
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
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
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            {/* Order Type Row */}
                            <div className="tm-order-type-row">
                                <span className="tm-order-label" style={{ marginBottom: 0 }}>
                                    <ShoppingBag size={14} /> ORDER TYPE
                                </span>
                                <div className="tm-order-type-pills">
                                    <button
                                        type="button"
                                        className={`tm-order-type-pill ${orderType === "TAKEAWAY" ? "active" : ""}`}
                                        onClick={() => setOrderType("TAKEAWAY")}
                                    >
                                        Takeaway / Pickup
                                    </button>
                                    <button
                                        type="button"
                                        className={`tm-order-type-pill ${orderType === "DINE_IN" ? "active" : ""}`}
                                        onClick={() => setOrderType("DINE_IN")}
                                    >
                                        Dine-In
                                    </button>
                                </div>
                            </div>

                            {/* Customer Details Grid (NO Date / Time) */}
                            <div className="tm-order-customer-grid">
                                <div className="tm-order-field">
                                    <label className="tm-order-label">FULL NAME *</label>
                                    <input
                                        type="text"
                                        required
                                        className="tm-order-input"
                                        placeholder="Your name"
                                        value={customerName}
                                        onChange={(e) => setCustomerName(e.target.value)}
                                    />
                                </div>

                                <div className="tm-order-field">
                                    <label className="tm-order-label">MOBILE NUMBER *</label>
                                    <input
                                        type="tel"
                                        required
                                        className="tm-order-input"
                                        placeholder="+91 9876543210"
                                        value={customerPhone}
                                        onChange={(e) => setCustomerPhone(e.target.value)}
                                    />
                                </div>

                                <div className="tm-order-field">
                                    <label className="tm-order-label">EMAIL (OPTIONAL)</label>
                                    <input
                                        type="email"
                                        className="tm-order-input"
                                        placeholder="you@example.com"
                                        value={customerEmail}
                                        onChange={(e) => setCustomerEmail(e.target.value)}
                                    />
                                </div>

                                <div className="tm-order-field">
                                    <label className="tm-order-label">NOTES (OPTIONAL)</label>
                                    <input
                                        type="text"
                                        className="tm-order-input"
                                        placeholder="Less sugar, table no., any preference..."
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                    />
                                </div>
                            </div>

                            {error && <div className="tm-order-error">{error}</div>}
                        </div>

                        <div className="tm-order-footer">
                            <div className="tm-order-total-summary">
                                <strong>Est. Total: ₹{Math.round(totals.total)}</strong>
                                <span>
                                    {" "}
                                    · {totals.totalQty} item{totals.totalQty === 1 ? "" : "s"}
                                    {totals.tax > 0 ? ` (incl. ₹${Math.round(totals.tax)} tax)` : ""}
                                </span>
                            </div>

                            <button
                                type="submit"
                                className="tm-order-submit-btn"
                                disabled={submitting}
                            >
                                {submitting
                                    ? "Placing Order..."
                                    : canPlacePosOrder
                                        ? "Place Online Order"
                                        : "Order via WhatsApp"}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
