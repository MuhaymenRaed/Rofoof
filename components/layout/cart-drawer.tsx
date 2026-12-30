"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RetryImage } from "@/components/ui/retry-image";
import { useStore, cartLineKey, lineCeiling } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { rememberOrder } from "@/lib/device-orders";
import {
  X,
  Bag,
  Trash,
  Whatsapp,
  Check,
  Copy,
  Droplet,
  Percent,
  Sparkles,
  Tag,
  CUSTOM_TYPE_ICON,
} from "@/components/icons";
import { GuestBenefitsCard } from "@/components/checkout/guest-benefits-card";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { ExpandableNote } from "@/components/ui/expandable-note";
import { PieceSizes } from "@/components/special/builder-parts";
import { SpecialCartRow } from "@/components/special/special-cart-row";
import { soldDesigns, soldDisc } from "@/lib/special";
import { formatPrice } from "@/lib/format";
import {
  cartDiscountFor,
  customRequestTotal,
  deliveryOfferFor,
} from "@/lib/pricing";
import {
  CUSTOM_ORDER_COLOR,
  CUSTOM_TYPE_LABEL,
  MANUAL_ORDER_COLOR,
  deliveryFeeFor,
} from "@/lib/products";
import { provinceCodes, provinceLabelKey } from "@/lib/provinces";
import { placeOrderAction, findRecentOrderAction } from "@/lib/actions/orders";
import { previewCouponAction, type CouponPreview } from "@/lib/actions/coupons";
import { updateProfileAction } from "@/lib/actions/profile";
import {
  whatsappMessageUrl,
  sanitizePhoneInput,
  isValidPhone,
  isValidOptionalPhone,
} from "@/lib/contact";
import type { DictKey } from "@/lib/i18n";

type CSSVars = React.CSSProperties & Record<string, string>;
type Step = "cart" | "form" | "done";

/** Minimum designs in a custom sticker order — mirrors the request modal. */
const MIN_STICKER_IMAGES = 10;

// The just-placed order code, kept in sessionStorage so the success screen (and
// the code the buyer must copy) survives a Server-Action revalidation refresh /
// remount after checkout. Cleared when the buyer dismisses the drawer.
const DONE_KEY = "rofoof.checkout.done";

/** Map a coupon rejection reason to a friendly message. */
function couponMessage(p: CouponPreview): DictKey {
  switch (p.reason) {
    case "expired":
    case "not_started":
      return "cart.couponExpired";
    case "min_subtotal":
      return "cart.couponMin";
    // The code itself is finished — nobody can use it again.
    case "usage_limit":
      return "cart.couponUsed";
    // THIS customer is finished with it. Named separately because the remedy is
    // different: there is nothing to wait for and no bigger cart that fixes it.
    case "device_used":
    case "per_user_limit":
      return "cart.couponDeviceUsed";
    case "login_required":
      return "cart.couponLogin";
    default:
      return "cart.couponInvalid";
  }
}

export function CartDrawer() {
  const {
    cartOpen,
    closeCart,
    cart,
    cartCount,
    cartSubtotal,
    setQty,
    setLineSize,
    removeFromCart,
    clearCart,
    removedLines,
    clearRemovedLines,
    dropUnavailable,
    customRequests,
    removeCustomRequest,
    manualOrders,
    removeManualOrder,
    specialOrders,
    getSpecial,
    getProduct,
    pricingFor,
    offers,
    siteSettings,
    lang,
    t,
  } = useStore();
  const { user, ready, refresh } = useAuth();

  const [step, setStep] = useState<Step>("cart");
  const [promoDismissed, setPromoDismissed] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  /** optional backup number, so an order is never unreachable */
  const [phone2, setPhone2] = useState("");
  const [province, setProvince] = useState("");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  // A thrown checkout action (network drop, or a Server Action ID that no
  // longer exists after a new deploy) needs a refresh, not a blind retry.
  // Which of the two messages it gets depends on whether we managed to confirm
  // that no order landed — see the catch in submit().
  const [staleError, setStaleError] = useState<null | "checked" | "unknown">(
    null,
  );
  /** a queued sticker request is under the 10-design minimum */
  const [stickerMinError, setStickerMinError] = useState(false);
  const [stockError, setStockError] = useState(false);
  /** a special order's sheets or sizes were refused */
  const [specialError, setSpecialError] = useState(false);
  /** a hand-priced line was refused, or its price silently didn't apply */
  const [manualError, setManualError] = useState<DictKey | null>(null);
  const [manualIgnored, setManualIgnored] = useState(false);
  const [orderCode, setOrderCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [coupon, setCoupon] = useState<CouponPreview | null>(null);
  const [couponPending, setCouponPending] = useState(false);
  const [couponMsg, setCouponMsg] = useState<DictKey | null>(null);
  /** the code was refused AT CHECKOUT — shown next to the order button */
  const [couponError, setCouponError] = useState<DictKey | null>(null);

  // Close the drawer AND clear the just-placed order — the only place the
  // success screen is dismissed (an explicit user action), so a stray refresh
  // can never wipe it out from under the buyer.
  const dismiss = useCallback(() => {
    setOrderCode("");
    setCopied(false);
    try {
      sessionStorage.removeItem(DONE_KEY);
    } catch {
      /* ignore */
    }
    closeCart();
  }, [closeCart]);

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && dismiss();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cartOpen, dismiss]);

  // Restore a just-placed order after a remount (a Server-Action revalidation
  // refresh can remount this drawer and wipe its state — that's what made the
  // success screen vanish before the buyer could copy the code).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(DONE_KEY);
      if (saved) setOrderCode(saved);
    } catch {
      /* storage blocked — the in-memory state still covers the common case */
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Revert the *step* to the cart view a moment after the drawer closes, so a
  // half-finished checkout form doesn't reappear on reopen. The order code is
  // deliberately NOT cleared here — a post-checkout refresh can briefly flip
  // cartOpen, and clearing on that timer is exactly what used to wipe the
  // success screen before the buyer could copy the code. The code is cleared
  // only on an explicit dismiss (below) or when a new basket starts.
  useEffect(() => {
    if (cartOpen) return;
    const id = setTimeout(() => setStep("cart"), 300);
    return () => clearTimeout(id);
  }, [cartOpen]);

  // Once the buyer starts a NEW basket after a completed order, drop the stored
  // success so the drawer shows the fresh cart instead of the old confirmation.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!orderCode) return;
    if (
      cart.length === 0 &&
      customRequests.length === 0 &&
      manualOrders.length === 0 &&
      specialOrders.length === 0
    )
      return;
    setOrderCode("");
    setStep("cart");
    try {
      sessionStorage.removeItem(DONE_KEY);
    } catch {
      /* ignore */
    }
  }, [
    orderCode,
    cart.length,
    customRequests.length,
    manualOrders.length,
    specialOrders.length,
  ]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Prefill checkout details from the signed-in profile (only empty fields).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (step !== "form" || !user) return;
    setName((v) => v || user.name || "");
    setPhone((v) => v || user.phone || "");
    setPhone2((v) => v || user.phone2 || "");
    setProvince((v) => v || user.provinceCode || "");
  }, [step, user]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // A manual order carries the customer it was raised for, so it beats the
  // admin's OWN profile for name and address — otherwise an admin creating an
  // order for someone else would ship it to themselves. Runs after the profile
  // prefill above and overwrites those two fields deliberately; phone and
  // province are not in the manual form and stay for the admin to fill in.
  /* eslint-disable react-hooks/set-state-in-effect */
  const manualContact = manualOrders.find(
    (m) => m.customerName || m.addressLine,
  );
  useEffect(() => {
    if (step !== "form" || !manualContact) return;
    if (manualContact.customerName) setName(manualContact.customerName);
    if (manualContact.addressLine) setAddress(manualContact.addressLine);
  }, [step, manualContact]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // An order needs a name, phone, province and a full address. The note is
  // the only optional field.
  const canCheckout =
    name.trim() !== "" &&
    isValidPhone(phone) &&
    isValidOptionalPhone(phone2) &&
    province !== "" &&
    address.trim() !== "";

  // Display-only preview; place_order() recomputes everything at checkout and
  // likewise applies only the BEST single money discount (offer vs coupon).
  const cartDiscount = cartDiscountFor(cartSubtotal, offers);
  const deliveryOffer = deliveryOfferFor(cartSubtotal, offers);
  const couponDiscount = coupon?.valid ? (coupon.discount ?? 0) : 0;
  const moneyDiscount = Math.max(cartDiscount?.amount ?? 0, couponDiscount);
  const couponWins = couponDiscount > (cartDiscount?.amount ?? 0);

  // Delivery: province rule (Karbala cheaper), beaten by a cheaper offer.
  // Before the province is picked we fall back to the saved profile value.
  const deliveryProvince = province || user?.provinceCode || "";
  const baseDelivery = deliveryFeeFor(deliveryProvince, siteSettings);
  const deliveryFee =
    deliveryOffer?.deliveryFee != null
      ? Math.min(baseDelivery, deliveryOffer.deliveryFee)
      : baseDelivery;

  const previewTotal = Math.max(cartSubtotal - moneyDiscount, 0) + deliveryFee;

  async function applyCoupon() {
    const code = couponInput.trim();
    if (!code || couponPending) return;
    setCouponPending(true);
    const res = await previewCouponAction(code, cartSubtotal);
    setCouponPending(false);
    if (res.valid) {
      setCoupon(res);
      setCouponMsg(null);
    } else {
      setCoupon(null);
      setCouponMsg(couponMessage(res));
    }
  }

  function removeCoupon() {
    setCoupon(null);
    setCouponMsg(null);
    setCouponInput("");
  }

  // Editing the cart changes the subtotal, which can change (or invalidate)
  // the coupon — re-check it so the shown discount is never stale.
  useEffect(() => {
    const code = coupon?.code;
    if (!code) return;
    let active = true;
    void (async () => {
      const res = await previewCouponAction(code, cartSubtotal);
      if (!active) return;
      if (res.valid) setCoupon(res);
      else {
        setCoupon(null);
        setCouponMsg(couponMessage(res));
      }
    })();
    return () => {
      active = false;
    };
    // re-run on subtotal changes only; `coupon.code` is stable while applied
  }, [cartSubtotal, coupon?.code]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !isValidPhone(phone) || !province || !address.trim())
      return;
    if (!isValidOptionalPhone(phone2)) return;

    // A sticker request saved before the 10-design minimum existed would be
    // rejected server-side with a generic error — name the real reason instead.
    if (
      customRequests.some(
        (r) => r.type === "sticker" && r.images.length < MIN_STICKER_IMAGES,
      )
    ) {
      setStickerMinError(true);
      return;
    }

    setPending(true);
    setError(false);
    setStaleError(null);
    setStickerMinError(false);
    setStockError(false);
    setSpecialError(false);
    setManualError(null);
    setManualIgnored(false);
    setCouponError(null);

    const contact = {
      customerName: name,
      customerPhone: phone,
      customerPhone2: phone2.trim() || null,
      provinceCode: province,
      addressLine: address.trim(),
    };

    // Stamped before the request goes out, so the recovery lookup in the catch
    // can tell an order THIS attempt created from one the same buyer placed a
    // few minutes ago.
    const startedAt = Date.now();

    /** The one way this checkout ends well — shared by both paths below. */
    const finish = (code: string) => {
      setOrderCode(code);
      // An account's orders are already its own; a guest's are kept here, so
      // the bell can say when this one moves on.
      if (!user) rememberOrder(code, phone);
      try {
        sessionStorage.setItem(DONE_KEY, code);
      } catch {
        /* ignore */
      }
      clearCart();
      removeCoupon();
      setStep("done");
    };

    // Products AND queued custom requests go out as ONE order — the whole cart
    // is a single order in the customer's page, the dashboard, and the stats.
    // Wrapped so a THROWN action resets the button instead of leaving it stuck
    // on "sending"; what that thrown action MEANS is worked out in the catch.
    let res: Awaited<ReturnType<typeof placeOrderAction>>;
    try {
      res = await placeOrderAction({
        ...contact,
        notes: note.trim() || null,
        couponCode: coupon?.valid ? (coupon.code ?? null) : null,
        // What the shopper can see on this screen right now. Sent so the server
        // can check it against what the database actually charges — see the
        // regression alarm in placeOrderAction. Not a price: the server ignores
        // it for everything except that comparison.
        quotedDiscount: moneyDiscount,
        items: cart.map((l) => ({
          productId: l.id,
          itemId: l.itemId ?? null,
          qty: l.qty,
          waterproof: l.waterproof ?? false,
          size: getProduct(l.id)?.twoSizes ? (l.size ?? "large") : undefined,
          customImageUrl: l.customImageUrl ?? null,
          note: l.note ?? null,
        })),
        customs: customRequests.map((r) => ({
          type: r.type,
          waterproof: r.waterproof,
          description: r.description,
          images: r.images,
          manualTotal: r.manualTotal ?? null,
        })),
        manuals: manualOrders.map((m) => ({
          title: m.title,
          description: m.description,
          price: m.price,
        })),
        specials: specialOrders.map((l) => ({
          specialId: l.specialId,
          waterproof: l.waterproof,
          note: l.note,
          ...(l.sheets
            ? { sheets: l.sheets }
            : l.disc
              ? { disc: soldDisc(l, getSpecial(l.specialId)) }
              : { designs: soldDesigns(l, getSpecial(l.specialId)) }),
          manualTotal: l.manualTotal ?? null,
        })),
      });
    } catch {
      // The action threw: either a Server Action id that no longer exists after
      // a deploy, or — far more likely on the mobile data these shoppers are
      // on — a connection that dropped. The two are indistinguishable from
      // here, and they need opposite advice, so don't guess.
      //
      // A dropped connection can drop the RESPONSE to a request that already
      // placed the order. Telling the shopper "no order was created" (which is
      // what this used to do) is the one answer that makes them order again and
      // the shop ship twice. So ask the server whether it landed.
      const recovered = await findRecentOrderAction({ ...contact, startedAt });
      setPending(false);
      if (recovered.found) {
        // It went through — the reply was all that was lost. Show the success
        // screen with the real code, exactly as if nothing had gone wrong.
        finish(recovered.code);
        return;
      }
      setStaleError(recovered.checked ? "checked" : "unknown");
      return;
    }

    setPending(false);
    if (!res.ok) {
      // Someone else took the last piece while this cart was open. Name that,
      // rather than the generic failure — the shopper can fix it themselves by
      // dropping the design, and "something went wrong" wouldn't tell them so.
      if (res.error === "out_of_stock") setStockError(true);
      // The catalogue this browser holds is cached for up to five minutes, so a
      // product hidden moments ago can still look fine here. place_order() is
      // the authority and it named the id it refused — drop that line so the
      // very next press goes through, instead of failing identically until the
      // cache turns over.
      // A special product the admin just hid goes the same way.
      else if (
        res.error === "unavailable" ||
        res.error === "special_unavailable"
      ) {
        // If the id matches nothing here (a line already gone, or a refusal we
        // can't place), fall back to the generic message rather than leaving
        // the button looking like it did nothing at all.
        const dropped = res.unavailableId
          ? dropUnavailable(res.unavailableId)
          : false;
        if (!dropped) setError(true);
      }
      // A sheet with too few stickers, say. The window prevents that, so this
      // is an old basket; the customer can fix it.
      else if (res.error === "special_invalid") setSpecialError(true);
      // Admin-only paths: the hand-priced line was refused. Each of these has a
      // specific remedy, so neither is worth flattening into "try again".
      else if (res.error === "manual_forbidden")
        setManualError("manual.forbidden");
      else if (res.error === "manual_unsupported")
        setManualError("manual.unsupported");
      // The code is spent — by this customer, or by everyone. The cart couldn't
      // know: only checkout has the phone number the ledger also matches on.
      // Drop it from the totals and name it, so pressing Order again goes
      // through at the honest price instead of failing the same way twice.
      else if (
        res.error === "coupon_used" ||
        res.error === "coupon_exhausted"
      ) {
        removeCoupon();
        setCouponError(
          res.error === "coupon_used"
            ? "cart.couponDeviceUsed"
            : "cart.couponUsed",
        );
      }
      // The database refused the code outright — expired, under its minimum,
      // aimed at another account, or gone. The ORDER WAS NOT PLACED: rather
      // than silently billing full price for a basket that showed a discount
      // a moment ago (which is what used to happen), place_order() rolled the
      // whole thing back. Same remedy as above: take the code off, say why,
      // and the next press goes through at the price now on screen.
      else if (res.error === "coupon_invalid") {
        removeCoupon();
        setCouponError(
          couponMessage({ valid: false, reason: res.couponReason }),
        );
      } else setError(true);
      return;
    }

    // The order went through but the database priced it automatically. Not a
    // failure — but the admin has to know before the total is acted on.
    if (res.manualPriceIgnored) setManualIgnored(true);

    // Persists the code so the success screen survives any refresh/remount the
    // checkout action triggers, clears the basket, and drops the spent coupon —
    // a completed redemption must never carry into the next basket. Shared with
    // the recovery path above so both end in exactly the same state.
    finish(res.code);

    // Signed-in user typed details their profile was missing (or changed
    // them) — save it now so future checkouts are prefilled automatically
    // instead of asking again every time.
    if (
      user &&
      (user.phone !== phone ||
        user.phone2 !== (phone2.trim() || null) ||
        user.provinceCode !== province)
    ) {
      void updateProfileAction({
        fullName: user.name || name,
        phone,
        phone2: phone2.trim() || null,
        provinceCode: province,
      }).then((r) => {
        if (r.ok) void refresh();
      });
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(orderCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked (insecure context) — the code is still selectable */
    }
  }

  const waHref = whatsappMessageUrl(`${t("checkout.title")} ${orderCode}`);

  return (
    <div
      className={`fixed inset-0 z-50 ${cartOpen ? "" : "pointer-events-none"}`}
      aria-hidden={!cartOpen}
    >
      <div
        onClick={dismiss}
        className={`absolute inset-0 bg-black/45 backdrop-blur-[2px] transition-opacity duration-[var(--dur-slow)] ease-[var(--ease-out)] ${
          cartOpen ? "opacity-100" : "opacity-0"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("cart.title")}
        // Slides on `translate`, which Tailwind v4 emits as its own CSS
        // property — so the drawer's travel never fights the `.tap` press
        // transform on anything inside it. Hidden once it is out of view, or its
        // shadow leaks along the edge of every page and Tab walks into it.
        className={`absolute inset-y-0 end-0 flex w-[88%] max-w-[380px] flex-col bg-surface shadow-2xl transition-[translate,visibility] duration-[var(--dur-slow)] ease-[var(--ease-out)] ${
          cartOpen
            ? "translate-x-0"
            : "invisible ltr:translate-x-full rtl:-translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line-2 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
            <Bag size={18} className="text-brand" />
            {step === "form" ? t("checkout.title") : t("cart.title")}
            {step === "cart" && cartCount > 0 && (
              <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-bold text-brand">
                {cartCount} {t("cart.items")}
              </span>
            )}
          </h2>
          <button
            type="button"
            onClick={dismiss}
            aria-label={t("aria.close")}
            className="tap grid h-9 w-9 place-items-center rounded-lg text-ink-2 transition hover:bg-surface-2 hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        {/* Items the catalogue stopped offering while they sat in this basket.
            Rendered ABOVE the step content rather than inside the checkout form,
            because the removal happens as soon as the catalogue loads — long
            before the shopper reaches checkout — and because it changes the
            total, which they are owed an explanation for either way. Hidden on
            the success screen: the order is placed, the basket is empty, and
            there is nothing left to act on. */}
        {removedLines.length > 0 && !orderCode && (
          <div className="border-b border-amber-500/20 bg-amber-500/10 px-5 py-3">
            <p className="text-xs font-semibold leading-relaxed text-amber-700">
              {removedLines.length === 1
                ? t("cart.unavailableOne")
                : t("cart.unavailableMany")}
            </p>
            {/* Name what we can. A vanished PRODUCT leaves no name behind — it
                is gone from the catalogue we render from — so those lines are
                covered by the sentence above and nothing is invented here. */}
            {removedLines.some((l) => l.nameAr || l.nameEn) && (
              <p className="mt-1 text-[11px] font-bold text-amber-700/90">
                {t("cart.unavailableNamed")}{" "}
                {removedLines
                  .map((l) => (lang === "ar" ? l.nameAr : l.nameEn))
                  .filter(Boolean)
                  .join(lang === "ar" ? "، " : ", ")}
              </p>
            )}
            <button
              type="button"
              onClick={clearRemovedLines}
              className="tap mt-2 rounded-lg bg-amber-500 px-3 py-1.5 text-[11px] font-bold text-white transition hover:opacity-90"
            >
              {t("cart.unavailableDismiss")}
            </button>
          </div>
        )}

        {/* Success — driven by orderCode (not `step`) so a post-checkout refresh
            can't swap it for the empty-cart screen before the buyer copies it. */}
        {orderCode ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-emerald-500/15 text-emerald-500">
              <Check size={30} />
            </div>
            <p className="text-lg font-black text-ink">
              {t("checkout.successTitle")}
            </p>
            <p className="text-sm text-ink-3">{t("checkout.successHint")}</p>
            {/* Admin-only: the order exists but was priced automatically. Shown
                on the success screen, not as a failure, because that is exactly
                what happened — and it must not be missed. */}
            {manualIgnored && (
              <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-start text-[11px] font-semibold leading-relaxed text-amber-700">
                {t("manual.ignoredWarning")}
              </p>
            )}
            <button
              type="button"
              onClick={copyCode}
              aria-label={t("checkout.copyCode")}
              className="tap mt-1 flex items-center gap-2.5 rounded-xl border border-line-2 bg-surface-2 px-5 py-2 text-lg font-black tracking-wide text-brand transition hover:border-brand"
            >
              <span dir="ltr">{orderCode}</span>
              {copied ? (
                <Check size={17} className="text-emerald-500" />
              ) : (
                <Copy size={16} className="text-ink-3" />
              )}
            </button>
            <p className="-mt-1 text-[11px] font-semibold text-ink-3">
              {copied ? t("checkout.codeCopied") : t("checkout.copyCode")}
            </p>
            {/* Guests have no history — remind them to keep the ID for tracking. */}
            {ready && !user && (
              <p className="max-w-xs text-[12px] font-semibold text-ink-3">
                {t("checkout.guestSaveId")}
              </p>
            )}
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="tap cta mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-white transition"
            >
              <Whatsapp size={18} />
              {t("checkout.sendWhatsapp")}
            </a>
            <button
              type="button"
              onClick={dismiss}
              className="tap text-sm font-bold text-ink-3 transition hover:text-ink"
            >
              {t("checkout.done")}
            </button>
          </div>
        ) : cart.length === 0 &&
          customRequests.length === 0 &&
          manualOrders.length === 0 &&
          specialOrders.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="grid h-16 w-16 place-items-center rounded-full bg-surface-2 text-ink-3">
              <Bag size={28} />
            </div>
            <p className="font-bold text-ink">{t("cart.empty")}</p>
            <p className="text-sm text-ink-3">{t("cart.emptyHint")}</p>
            <Link
              href="/store"
              onClick={closeCart}
              className="tap cta mt-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition"
            >
              {t("cart.browse")}
            </Link>
          </div>
        ) : step === "form" ? (
          /* Checkout form */
          <form
            onSubmit={submit}
            className="flex flex-1 flex-col overflow-y-auto"
          >
            <div className="flex-1 space-y-3 px-5 py-4">
              {/* Guests: explain the perks of an account without blocking the
                  sale. Dismissed by "Continue as guest" — never forced. */}
              {ready && !user && !promoDismissed && (
                <GuestBenefitsCard onContinue={() => setPromoDismissed(true)} />
              )}
              <Field label={t("checkout.name")}>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="dash-input"
                />
              </Field>
              <Field label={t("checkout.phone")}>
                <input
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                  required
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="07XXXXXXXXX"
                  className="dash-input text-start"
                />
                {phone.trim() !== "" && !isValidPhone(phone) && (
                  <span className="mt-1 block text-[11px] font-semibold text-red-500">
                    {t("checkout.invalidPhone")}
                  </span>
                )}
              </Field>
              <Field label={t("checkout.phone2")}>
                <input
                  value={phone2}
                  onChange={(e) =>
                    setPhone2(sanitizePhoneInput(e.target.value))
                  }
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="07XXXXXXXXX"
                  className="dash-input text-start"
                />
                <span className="mt-1 block text-[11px] text-ink-3">
                  {t("checkout.phone2Hint")}
                </span>
                {phone2.trim() !== "" && !isValidPhone(phone2) && (
                  <span className="mt-1 block text-[11px] font-semibold text-red-500">
                    {t("checkout.invalidPhone")}
                  </span>
                )}
              </Field>
              <Field label={t("checkout.province")}>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  required
                  className="dash-input cursor-pointer"
                >
                  <option value="" disabled>
                    {t("checkout.selectProvince")}
                  </option>
                  {provinceCodes.map((code) => (
                    <option key={code} value={code}>
                      {t(provinceLabelKey(code))}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("checkout.address")}>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  required
                  className="dash-input"
                />
              </Field>
              <Field label={t("checkout.note")}>
                <input
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="dash-input"
                />
              </Field>

              {error && (
                <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
                  {t("checkout.error")}
                </p>
              )}

              {stickerMinError && (
                <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
                  {t("cart.stickerMin")}
                </p>
              )}

              {stockError && (
                <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700">
                  {t("cart.outOfStock")}
                </p>
              )}

              {specialError && (
                <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold leading-relaxed text-red-500">
                  {t("special.checkoutError")}
                </p>
              )}

              {couponError && (
                <p className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-semibold leading-relaxed text-amber-700">
                  {t(couponError)}
                  {/* Every checkout-time refusal ends the same way: the code is
                      off the basket and the total above is now the real one. */}
                  <span className="mt-0.5 block font-medium">
                    {t("cart.couponDropped")}
                  </span>
                </p>
              )}

              {manualError && (
                <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold leading-relaxed text-red-500">
                  {t(manualError)}
                </p>
              )}

              {staleError && (
                <div className="rounded-xl bg-amber-500/10 px-3 py-2.5 text-xs font-semibold leading-relaxed text-amber-700">
                  <p>
                    {t(
                      staleError === "checked"
                        ? "checkout.stale"
                        : "checkout.staleUnknown",
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="tap mt-2 rounded-lg bg-amber-500 px-3 py-1.5 font-bold text-white transition hover:opacity-90"
                  >
                    {t("checkout.reload")}
                  </button>
                </div>
              )}
            </div>

            <div className="border-t border-line-2 px-5 py-4">
              {moneyDiscount > 0 && (
                <div className="mb-2 flex items-center justify-between text-xs font-bold text-emerald-600">
                  <span className="flex items-center gap-1.5">
                    <Percent size={12} />
                    {couponWins
                      ? coupon?.code
                      : lang === "ar"
                        ? cartDiscount?.offer.titleAr
                        : cartDiscount?.offer.titleEn}
                  </span>
                  <span>-{formatPrice(moneyDiscount, lang)}</span>
                </div>
              )}
              <div className="mb-2 flex items-center justify-between text-xs text-ink-2">
                <span>{t("cart.delivery")}</span>
                <span className="font-bold">
                  {deliveryFee === 0
                    ? t("cart.freeDelivery")
                    : formatPrice(deliveryFee, lang)}
                </span>
              </div>
              <div className="mb-3 flex items-center justify-between">
                <span className="font-bold text-ink">{t("cart.total")}</span>
                <span className="text-lg font-black text-brand">
                  {formatPrice(previewTotal, lang)}
                </span>
              </div>
              {!canCheckout && (
                <p className="mb-2 text-center text-[11px] font-semibold text-ink-3">
                  {t("checkout.required")}
                </p>
              )}
              <button
                type="submit"
                disabled={pending || !canCheckout}
                className="tap cta flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 py-3.5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-60"
              >
                {pending ? t("checkout.placing") : t("checkout.confirm")}
              </button>
              <button
                type="button"
                onClick={() => setStep("cart")}
                className="tap mt-2 w-full text-center text-xs font-bold text-ink-3 transition hover:text-ink"
              >
                {t("checkout.back")}
              </button>
            </div>
          </form>
        ) : (
          /* Cart list */
          <>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {cart.map((line) => {
                const product = getProduct(line.id);
                if (!product) return null;
                const key = cartLineKey(line);
                const item = line.itemId
                  ? product.items.find((i) => i.id === line.itemId)
                  : undefined;
                const name = lang === "ar" ? product.nameAr : product.nameEn;
                const itemName = item
                  ? lang === "ar"
                    ? item.nameAr
                    : item.nameEn
                  : "";
                const thumb =
                  line.customImageUrl ?? item?.imageUrl ?? product.image;
                const pricing = pricingFor(line);
                const style: CSSVars = { "--c": product.color };
                return (
                  <div
                    key={key}
                    style={style}
                    className="flex gap-3 rounded-2xl border border-line-2 bg-surface-2/50 p-3"
                  >
                    <div
                      className="relative grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-xl text-3xl"
                      style={{
                        background:
                          "color-mix(in srgb, var(--c) 14%, var(--surface))",
                      }}
                    >
                      {thumb ? (
                        <RetryImage
                          src={thumb}
                          alt={name}
                          fill
                          sizes="64px"
                          className="object-cover"
                        />
                      ) : (
                        product.emoji
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="line-clamp-1 text-[13px] font-bold leading-snug text-ink">
                            {name}
                          </h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            {itemName && (
                              <span className="text-[10px] font-semibold text-ink-3">
                                {itemName}
                              </span>
                            )}
                            {line.waterproof && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/12 px-1.5 py-0.5 text-[9px] font-bold text-sky-600">
                                <Droplet size={9} /> {t("badge.waterproof")}
                              </span>
                            )}
                            {pricing.free > 0 && (
                              <span className="rounded-full bg-emerald-500/12 px-1.5 py-0.5 text-[9px] font-bold text-emerald-600">
                                {pricing.free} {t("cart.free")}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFromCart(key)}
                          aria-label={t("cart.remove")}
                          className="tap shrink-0 text-ink-3 transition hover:text-brand"
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                      {/* The note the shopper typed in the product modal, read
                          back to them. It used to travel to the shop invisibly:
                          typed once, never shown again, and unverifiable until
                          the order was already placed — on a package, where one
                          note is attached to every design picked, that meant
                          several lines carrying instructions nobody could see. */}
                      {line.note && (
                        <ExpandableNote
                          text={line.note}
                          className="mt-1.5 text-[10px] text-ink-3"
                        />
                      )}
                      {product.twoSizes && (
                        <div className="mt-2 w-32">
                          <PieceSizes
                            kind="brooch"
                            size={line.size ?? "large"}
                            onSize={(size) => setLineSize(key, size)}
                          />
                        </div>
                      )}
                      <div className="mt-auto flex items-center justify-between pt-2">
                        {/* Quantities are chosen here, not on the package
                            thumbnails, so this is where the ceiling shows: the
                            + stops at whatever is left of this exact design. */}
                        <QtyStepper
                          value={line.qty}
                          onChange={(q) => setQty(key, q)}
                          min={1}
                          max={lineCeiling(cart, line, product)}
                          size="sm"
                        />
                        <span className="flex flex-col items-end leading-tight">
                          <span
                            className="text-sm font-extrabold"
                            style={{ color: "var(--c)" }}
                          >
                            {formatPrice(pricing.total, lang)}
                          </span>
                          {/* By-count lines show the unit they landed on. The
                              ladder is pooled across the cart, so this figure is
                              the only place a shopper can see that adding a
                              piece over there made this line cheaper. */}
                          {product.volumePriced && (
                            <span className="text-[9px] font-bold text-ink-3">
                              {formatPrice(pricing.unit, lang)}{" "}
                              {t("product.perUnit")}
                            </span>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Special orders: the shop's custom products, with the
                  customer's own designs on them */}
              {specialOrders.map((l) => (
                <SpecialCartRow key={l.id} line={l} />
              ))}

              {/* Queued custom design requests — priced per uploaded image */}
              {customRequests.map((req) => {
                const meta = CUSTOM_TYPE_LABEL[req.type];
                const Icon = CUSTOM_TYPE_ICON[req.type];
                return (
                  <div
                    key={req.id}
                    className="flex gap-3 rounded-2xl border p-3"
                    style={{
                      borderColor: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 40%, transparent)`,
                      background: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 6%, var(--surface))`,
                    }}
                  >
                    <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl">
                      <RetryImage
                        src={req.images[0]}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                      {req.images.length > 1 && (
                        <span className="absolute bottom-0 inset-x-0 bg-black/60 py-0.5 text-center text-[9px] font-bold text-white">
                          +{req.images.length - 1}
                        </span>
                      )}
                    </div>

                    <div className="flex min-w-0 flex-1 flex-col">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
                            <Sparkles
                              size={12}
                              style={{ color: CUSTOM_ORDER_COLOR }}
                            />
                            {t("custom.badge")}
                          </h3>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-ink-3">
                              <Icon size={11} />
                              {lang === "ar" ? meta.ar : meta.en}
                            </span>
                            {/* Not "× 6": a custom request has no quantity — the
                                number is how many designs were uploaded, each
                                made once. A × in front of it reads as six
                                copies, which is what the admin's board was
                                also showing. */}
                            <span className="text-[10px] font-semibold text-ink-3">
                              {req.images.length} {t("custom.designsCount")}
                            </span>
                            {req.waterproof && (
                              <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/12 px-1.5 py-0.5 text-[9px] font-bold text-sky-600">
                                <Droplet size={9} /> {t("badge.waterproof")}
                              </span>
                            )}
                            {/* Only an admin can have set this, and only they
                                will see it — a customer's request never has one */}
                            {req.manualTotal != null && (
                              <span
                                className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white"
                                style={{ background: MANUAL_ORDER_COLOR }}
                              >
                                <Tag size={9} />{" "}
                                {t("custom.manualPriceApplied")}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeCustomRequest(req.id)}
                          aria-label={t("cart.remove")}
                          className="tap shrink-0 text-ink-3 transition hover:text-brand"
                        >
                          <Trash size={16} />
                        </button>
                      </div>
                      <div className="mt-auto flex items-center justify-end pt-2">
                        <span
                          className="text-sm font-extrabold"
                          style={{
                            color:
                              req.manualTotal != null
                                ? MANUAL_ORDER_COLOR
                                : CUSTOM_ORDER_COLOR,
                          }}
                        >
                          {formatPrice(customRequestTotal(req), lang)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Admin manual lines — off-catalogue jobs priced by hand. They
                  have no artwork and no quantity to step, so the row is just
                  what it is and what it costs. */}
              {manualOrders.map((m) => (
                <div
                  key={m.id}
                  className="flex gap-3 rounded-2xl border p-3"
                  style={{
                    borderColor: `color-mix(in srgb, ${MANUAL_ORDER_COLOR} 40%, transparent)`,
                    background: `color-mix(in srgb, ${MANUAL_ORDER_COLOR} 6%, var(--surface))`,
                  }}
                >
                  <div
                    className="grid h-16 w-16 shrink-0 place-items-center rounded-xl text-white"
                    style={{ background: MANUAL_ORDER_COLOR }}
                  >
                    <Tag size={24} />
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="line-clamp-1 text-[13px] font-bold text-ink">
                          {m.title}
                        </h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-black text-white"
                            style={{ background: MANUAL_ORDER_COLOR }}
                          >
                            {t("manual.badge")}
                          </span>
                          {m.customerName && (
                            <span className="truncate text-[10px] font-semibold text-ink-3">
                              {m.customerName}
                            </span>
                          )}
                        </div>
                        {m.description && (
                          <p className="mt-1 line-clamp-2 text-[10px] italic text-ink-3">
                            {m.description}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeManualOrder(m.id)}
                        aria-label={t("cart.remove")}
                        className="tap shrink-0 text-ink-3 transition hover:text-brand"
                      >
                        <Trash size={16} />
                      </button>
                    </div>
                    <div className="mt-auto flex items-center justify-end pt-2">
                      <span
                        className="text-sm font-extrabold"
                        style={{ color: MANUAL_ORDER_COLOR }}
                      >
                        {formatPrice(m.price, lang)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-line-2 px-5 py-4">
              {/* Discount code */}
              <div className="mb-3">
                {coupon?.valid ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
                    <Percent size={13} className="shrink-0 text-emerald-600" />
                    <span
                      dir="ltr"
                      className="flex-1 truncate text-xs font-black text-emerald-600"
                    >
                      {coupon.code}
                    </span>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="tap text-[11px] font-bold text-ink-3 transition hover:text-red-500"
                    >
                      {t("cart.couponRemove")}
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <input
                      value={couponInput}
                      onChange={(e) =>
                        setCouponInput(e.target.value.toUpperCase())
                      }
                      placeholder={t("cart.coupon")}
                      aria-label={t("cart.coupon")}
                      dir="ltr"
                      className="dash-input h-9 flex-1 text-start"
                    />
                    <button
                      type="button"
                      onClick={applyCoupon}
                      disabled={couponPending || couponInput.trim() === ""}
                      className="tap cta shrink-0 rounded-xl bg-surface-2 px-4 text-xs font-bold text-ink-2 transition hover:bg-brand hover:text-white disabled:opacity-50"
                    >
                      {couponPending ? "…" : t("cart.couponApply")}
                    </button>
                  </div>
                )}
                {couponMsg && (
                  <p className="mt-1.5 text-[11px] font-semibold text-red-500">
                    {t(couponMsg)}
                  </p>
                )}
                {coupon?.valid && coupon.scoped && (
                  <p className="mt-1.5 text-[11px] font-semibold text-ink-3">
                    {t("cart.couponScoped")}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between text-ink-2">
                  <span>{t("cart.subtotal")}</span>
                  <span className="font-bold text-ink">
                    {formatPrice(cartSubtotal, lang)}
                  </span>
                </div>
                {moneyDiscount > 0 && (
                  <div className="flex items-center justify-between text-emerald-600">
                    <span className="flex items-center gap-1.5 text-xs font-bold">
                      <Percent size={12} />
                      {couponWins
                        ? coupon?.code
                        : lang === "ar"
                          ? cartDiscount?.offer.titleAr
                          : cartDiscount?.offer.titleEn}
                    </span>
                    <span className="font-bold">
                      -{formatPrice(moneyDiscount, lang)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between text-ink-2">
                  <span>{t("cart.delivery")}</span>
                  {deliveryFee === 0 ? (
                    <span className="text-xs font-bold text-emerald-600">
                      {t("cart.freeDelivery")}
                    </span>
                  ) : (
                    <span
                      className={`font-bold ${
                        deliveryOffer ? "text-emerald-600" : "text-ink"
                      }`}
                    >
                      {formatPrice(deliveryFee, lang)}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-line-2 pt-3">
                <span className="font-bold text-ink">{t("cart.total")}</span>
                <span className="text-lg font-black text-brand">
                  {formatPrice(previewTotal, lang)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setStep("form")}
                className="tap cta mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand px-5 py-3.5 text-sm font-bold text-white transition"
              >
                {t("checkout.proceed")}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-ink-2">{label}</span>
      {children}
    </label>
  );
}
