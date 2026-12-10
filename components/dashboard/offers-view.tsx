"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers/store-provider";
import {
  Plus,
  Trash,
  Zap,
  Gift,
  Percent,
  Truck,
  Layers,
  Grid,
  Package,
  Power,
} from "@/components/icons";
import { Countdown } from "@/components/ui/countdown";
import {
  ConfirmButton,
  ListMore,
  UndoBar,
  revealedRow,
  useCollapsible,
} from "@/components/dashboard/list-controls";
import { formatPrice } from "@/lib/format";
import { translate, type DictKey, type Lang } from "@/lib/i18n";
import {
  clearEndedOffersAction,
  createOfferAction,
  deleteOfferAction,
  setOfferActiveAction,
  setOffersActiveAction,
  stopAllOffersAction,
  type AdminOffer,
  type CreateOfferInput,
} from "@/lib/actions/offers";
import type { OfferKindDb } from "@/lib/supabase/types";
import type { OfferScope, Product, CategoryInfo } from "@/lib/products";

const KINDS: {
  id: OfferKindDb;
  key: DictKey;
  icon: React.ComponentType<{ size?: number }>;
}[] = [
  { id: "flash", key: "offer.kind.flash", icon: Zap },
  { id: "bundle", key: "offer.kind.bundle", icon: Gift },
  { id: "cart_percent", key: "offer.kind.cart_percent", icon: Percent },
  { id: "cart_delivery", key: "offer.kind.cart_delivery", icon: Truck },
];

const SCOPES: { id: OfferScope; key: DictKey; icon: React.ComponentType<{ size?: number }> }[] = [
  { id: "all", key: "offer.scope.all", icon: Layers },
  { id: "category", key: "offer.scope.category", icon: Grid },
  { id: "product", key: "offer.scope.product", icon: Package },
];

const PERCENT_PRESETS = [10, 15, 20, 25, 30, 40, 50];

/** Ends-at shortcuts, as offsets from "now". */
const DURATIONS: { key: DictKey; ms: number | "month" }[] = [
  { key: "offer.dur.day", ms: 24 * 3600e3 },
  { key: "offer.dur.3days", ms: 3 * 24 * 3600e3 },
  { key: "offer.dur.week", ms: 7 * 24 * 3600e3 },
  { key: "offer.dur.month", ms: "month" },
];

/** A Date as the value a datetime-local input takes (local time, minutes). */
function toLocalInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}`;
}

function durationEnd(ms: number | "month"): Date {
  const now = new Date();
  if (ms === "month") return new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59);
  return new Date(now.getTime() + ms);
}

type Status = "live" | "off" | "ended";
type Filter = "all" | Status;

function statusOf(o: AdminOffer, now: number | null): Status {
  if (o.endsAt && now !== null && new Date(o.endsAt).getTime() <= now) return "ended";
  return o.active ? "live" : "off";
}

const STATUS_ORDER: Record<Status, number> = { live: 0, off: 1, ended: 2 };

/** What an offer covers, in the admin's words. */
function targetName(
  scope: OfferScope,
  lang: Lang,
  category: CategoryInfo | undefined,
  product: Product | undefined,
): string {
  if (scope === "all") return translate("offer.scope.allProducts", lang);
  if (scope === "category") return category ? (lang === "ar" ? category.nameAr : category.nameEn) : "—";
  return product ? (lang === "ar" ? product.nameAr : product.nameEn) : "—";
}

/**
 * A title for the offer from what has been picked, in both languages, so the
 * common case is a few taps and no typing. The admin can still overwrite it;
 * once they do, it stops following the form.
 */
function suggestTitle(
  lang: Lang,
  kind: OfferKindDb,
  target: string,
  percent: number,
  buy: number,
  free: number,
  minCart: number,
  fee: number,
): string {
  const tr = (k: DictKey) => translate(k, lang);
  switch (kind) {
    case "flash":
      return lang === "ar" ? `خصم ${percent}% على ${target}` : `${percent}% off ${target}`;
    case "bundle":
      return lang === "ar"
        ? `اشترِ ${buy} واحصل على ${free} مجاناً — ${target}`
        : `Buy ${buy}, get ${free} free — ${target}`;
    case "cart_percent":
      return lang === "ar"
        ? `خصم ${percent}% على الطلبات فوق ${formatPrice(minCart, lang)}`
        : `${percent}% off orders over ${formatPrice(minCart, lang)}`;
    case "cart_delivery":
      return lang === "ar"
        ? `${fee === 0 ? tr("cart.freeDelivery") : `توصيل بـ ${formatPrice(fee, lang)}`} فوق ${formatPrice(minCart, lang)}`
        : `${fee === 0 ? tr("cart.freeDelivery") : `${formatPrice(fee, lang)} delivery`} over ${formatPrice(minCart, lang)}`;
  }
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`tap rounded-lg border px-2.5 py-1.5 text-[11px] font-bold tabular-nums transition ${
        on
          ? "border-brand bg-brand text-white"
          : "border-line bg-surface text-ink-2 hover:border-brand hover:text-brand"
      }`}
    >
      {children}
    </button>
  );
}

export function OffersView({ initialOffers }: { initialOffers: AdminOffer[] }) {
  const { t, lang, products, categories } = useStore();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  // Local copy for optimistic switches, re-seeded whenever the server sends a
  // fresh list (router.refresh()).
  const [offers, setOffers] = useState(initialOffers);
  const [seed, setSeed] = useState(initialOffers);
  if (seed !== initialOffers) {
    setSeed(initialOffers);
    setOffers(initialOffers);
  }

  // "now" captured post-mount (render must stay pure); null during SSR.
  const [now, setNow] = useState<number | null>(null);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setNow(Date.now());
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  /* ------------------------------ create form ----------------------------- */
  const [formOpen, setFormOpen] = useState(false);
  const [kind, setKind] = useState<OfferKindDb>("flash");
  const [scope, setScope] = useState<OfferScope>("all");
  const [categoryCode, setCategoryCode] = useState("");
  const [productId, setProductId] = useState("");
  const [buyQty, setBuyQty] = useState("2");
  const [freeQty, setFreeQty] = useState("1");
  const [minCart, setMinCart] = useState("20000");
  const [percent, setPercent] = useState("20");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [endsAt, setEndsAt] = useState("");
  const [titleAr, setTitleAr] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [titleTouched, setTitleTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scoped = kind === "flash" || kind === "bundle";
  const category = categories.find((c) => c.code === categoryCode);
  const product = products.find((p) => p.id === productId);

  /** Products per category, for the picker ("Stickers · 42"). */
  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) for (const c of p.categories) counts.set(c, (counts.get(c) ?? 0) + 1);
    return counts;
  }, [products]);

  const suggested = useMemo(() => {
    const args = [
      Number(percent) || 0,
      Number(buyQty) || 1,
      Number(freeQty) || 1,
      Number(minCart) || 0,
      Number(deliveryFee) || 0,
    ] as const;
    const target = (l: Lang) => targetName(scoped ? scope : "all", l, category, product);
    return {
      ar: suggestTitle("ar", kind, target("ar"), ...args),
      en: suggestTitle("en", kind, target("en"), ...args),
    };
  }, [kind, scope, scoped, category, product, percent, buyQty, freeQty, minCart, deliveryFee]);

  const shownTitleAr = titleTouched ? titleAr : suggested.ar;
  const shownTitleEn = titleTouched ? titleEn : suggested.en;

  function openForm() {
    setError(null);
    setFormOpen((v) => !v);
    // A flash sale must end; start the form on a sensible one.
    if (!endsAt) setEndsAt(toLocalInput(durationEnd(DURATIONS[1].ms)));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const tAr = shownTitleAr.trim();
    const tEn = shownTitleEn.trim();
    if (!tAr || !tEn) return setError(t("offer.needTitle"));
    if (scoped && scope === "product" && !productId) return setError(t("offer.needProduct"));
    if (scoped && scope === "category" && !categoryCode) return setError(t("offer.needCategory"));
    if (kind === "flash" && !endsAt) return setError(t("offer.needEnd"));

    const endsIso = endsAt ? new Date(endsAt).toISOString() : null;
    const target = {
      scope,
      productId: scope === "product" ? productId : null,
      categoryCode: scope === "category" ? categoryCode : null,
    };
    let input: CreateOfferInput;
    if (kind === "bundle") {
      input = {
        kind,
        titleAr: tAr,
        titleEn: tEn,
        ...target,
        buyQty: Number(buyQty) || 1,
        freeQty: Number(freeQty) || 1,
        endsAt: endsIso,
      };
    } else if (kind === "flash") {
      input = {
        kind,
        titleAr: tAr,
        titleEn: tEn,
        ...target,
        percent: Math.min(90, Math.max(1, Number(percent) || 1)),
        endsAt: endsIso!,
      };
    } else if (kind === "cart_percent") {
      input = {
        kind,
        titleAr: tAr,
        titleEn: tEn,
        minCartTotal: Number(minCart) || 0,
        percent: Math.min(90, Math.max(1, Number(percent) || 1)),
        endsAt: endsIso,
      };
    } else {
      input = {
        kind,
        titleAr: tAr,
        titleEn: tEn,
        minCartTotal: Number(minCart) || 0,
        deliveryFee: Number(deliveryFee) || 0,
        endsAt: endsIso,
      };
    }

    startTransition(async () => {
      const res = await createOfferAction(input);
      if (!res.ok) {
        setError(
          res.error === "migration_missing"
            ? t("dash.migrationOfferScope")
            : res.error === "invalid_input"
              ? t("offer.invalid")
              : (res.error ?? t("checkout.error")),
        );
        return;
      }
      setFormOpen(false);
      setTitleTouched(false);
      setTitleAr("");
      setTitleEn("");
      router.refresh();
    });
  }

  /* ------------------------------ list actions ---------------------------- */
  const [undo, setUndo] = useState<string[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const dismissUndo = useCallback(() => setUndo(null), []);

  function patch(ids: Set<string>, active: boolean) {
    setOffers((prev) => prev.map((o) => (ids.has(o.id) ? { ...o, active } : o)));
  }

  function toggle(offer: AdminOffer) {
    const next = !offer.active;
    patch(new Set([offer.id]), next);
    startTransition(async () => {
      const res = await setOfferActiveAction(offer.id, next);
      if (!res.ok) {
        patch(new Set([offer.id]), offer.active);
        setNotice(res.error ?? t("checkout.error"));
      }
      router.refresh();
    });
  }

  function remove(id: string) {
    const previous = offers;
    setOffers((prev) => prev.filter((o) => o.id !== id));
    startTransition(async () => {
      const res = await deleteOfferAction(id);
      if (!res.ok) {
        setOffers(previous);
        setNotice(res.error ?? t("checkout.error"));
      }
      router.refresh();
    });
  }

  function stopAll() {
    setNotice(null);
    const previous = offers;
    setOffers((prev) => prev.map((o) => ({ ...o, active: false })));
    startTransition(async () => {
      const res = await stopAllOffersAction();
      if (!res.ok) {
        setOffers(previous);
        setNotice(res.error);
        return;
      }
      setUndo(res.ids);
      router.refresh();
    });
  }

  function undoStop() {
    const ids = undo;
    if (!ids) return;
    setUndo(null);
    patch(new Set(ids), true);
    startTransition(async () => {
      const res = await setOffersActiveAction(ids, true);
      if (!res.ok) {
        patch(new Set(ids), false);
        setNotice(res.error ?? t("checkout.error"));
      }
      router.refresh();
    });
  }

  function clearEnded() {
    setNotice(null);
    const previous = offers;
    setOffers((prev) => prev.filter((o) => statusOf(o, now) !== "ended"));
    startTransition(async () => {
      const res = await clearEndedOffersAction();
      if (!res.ok) {
        setOffers(previous);
        setNotice(res.error);
        return;
      }
      router.refresh();
    });
  }

  /* -------------------------------- listing ------------------------------- */
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(() => {
    const c = { all: offers.length, live: 0, off: 0, ended: 0 };
    for (const o of offers) c[statusOf(o, now)]++;
    return c;
  }, [offers, now]);

  // Live first, then switched off, then ended — what needs attention on top.
  const listed = useMemo(
    () =>
      offers
        .filter((o) => filter === "all" || statusOf(o, now) === filter)
        .map((o, i) => ({ o, i }))
        .sort((a, b) => STATUS_ORDER[statusOf(a.o, now)] - STATUS_ORDER[statusOf(b.o, now)] || a.i - b.i)
        .map(({ o }) => o),
    [offers, filter, now],
  );

  const sectionRef = useRef<HTMLElement>(null);
  const list = useCollapsible(listed, sectionRef);

  function describe(o: AdminOffer): string {
    switch (o.kind) {
      case "bundle":
        return `${t("offer.buyQty")} ${o.buyQty} + ${o.freeQty} ${t("cart.free")}`;
      case "flash":
        return `-${o.percent}%`;
      case "cart_percent":
        return `≥ ${formatPrice(o.minCartTotal ?? 0, lang)} → ${
          o.percent ? `-${o.percent}%` : `-${formatPrice(o.fixedAmount ?? 0, lang)}`
        }`;
      case "cart_delivery":
        return `≥ ${formatPrice(o.minCartTotal ?? 0, lang)} → ${
          o.deliveryFee === 0 ? t("cart.freeDelivery") : formatPrice(o.deliveryFee ?? 0, lang)
        }`;
    }
  }

  const FILTERS: { id: Filter; key: DictKey }[] = [
    { id: "all", key: "offer.filter.all" },
    { id: "live", key: "offer.live" },
    { id: "off", key: "offer.off" },
    { id: "ended", key: "offer.expired" },
  ];

  return (
    <section
      ref={sectionRef}
      className="scroll-mt-24 rounded-2xl border border-line-2 bg-surface card-shadow"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-2 p-5">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink">
          <Zap size={16} className="text-brand" />
          {t("dash.offersTab")}
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-black tabular-nums text-ink-3">
            {offers.length}
          </span>
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          {counts.live > 0 && (
            <ConfirmButton
              icon={<Power size={14} />}
              label={t("offer.stopAll")}
              confirmLabel={`${t("offer.stopAllConfirm")} (${counts.live})`}
              onConfirm={stopAll}
              disabled={pending}
            />
          )}
          <button
            type="button"
            onClick={openForm}
            aria-expanded={formOpen}
            className="tap cta inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-bold text-white transition"
          >
            <Plus size={16} />
            {t("offer.new")}
          </button>
        </div>
      </div>

      {undo && (
        <UndoBar
          message={t("offer.stoppedN").replace("{n}", String(undo.length))}
          undoLabel={t("list.undo")}
          onUndo={undoStop}
          onDismiss={dismissUndo}
          pending={pending}
        />
      )}

      {/* Create form */}
      {formOpen && (
        <form onSubmit={submit} className="animate-settle space-y-4 border-b border-line-2 bg-surface-2/40 p-5">
          {/* 1. What kind */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                onClick={() => setKind(k.id)}
                aria-pressed={kind === k.id}
                className={`tap rounded-xl border px-2 py-2.5 text-[11px] font-bold transition ${
                  kind === k.id
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-surface text-ink-2 hover:border-brand hover:text-brand"
                }`}
              >
                <span className="inline-flex items-center justify-center gap-1.5">
                  <k.icon size={14} />
                  {t(k.key)}
                </span>
              </button>
            ))}
          </div>

          {/* 2. On what */}
          {scoped && (
            <div>
              <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.scope")}</span>
              <div className="grid grid-cols-3 gap-2">
                {SCOPES.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScope(s.id)}
                    aria-pressed={scope === s.id}
                    className={`tap flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-[11px] font-bold transition ${
                      scope === s.id
                        ? "border-accent-2 bg-accent-2-soft text-accent-2"
                        : "border-line bg-surface text-ink-2 hover:border-accent-2 hover:text-accent-2"
                    }`}
                  >
                    <s.icon size={16} />
                    {t(s.key)}
                  </button>
                ))}
              </div>

              {scope === "all" && (
                <p className="mt-2 text-[11px] text-ink-3">
                  {t("offer.scope.allHint").replace("{n}", String(products.length))}
                </p>
              )}

              {scope === "category" && (
                <label className="mt-3 block">
                  <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.category")}</span>
                  <select
                    value={categoryCode}
                    onChange={(e) => setCategoryCode(e.target.value)}
                    className="dash-input cursor-pointer"
                  >
                    <option value="" disabled>
                      —
                    </option>
                    {(["type", "theme"] as const).map((group) => {
                      const inGroup = categories.filter((c) => c.group === group);
                      if (inGroup.length === 0) return null;
                      return (
                        <optgroup key={group} label={t(group === "type" ? "offer.group.type" : "offer.group.theme")}>
                          {inGroup.map((c) => (
                            <option key={c.code} value={c.code}>
                              {lang === "ar" ? c.nameAr : c.nameEn} · {categoryCounts.get(c.code) ?? 0}
                            </option>
                          ))}
                        </optgroup>
                      );
                    })}
                  </select>
                  <span className="mt-1.5 block text-[11px] text-ink-3">{t("offer.scope.categoryHint")}</span>
                </label>
              )}

              {scope === "product" && (
                <label className="mt-3 block">
                  <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.product")}</span>
                  <select
                    value={productId}
                    onChange={(e) => setProductId(e.target.value)}
                    className="dash-input cursor-pointer"
                  >
                    <option value="" disabled>
                      —
                    </option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {lang === "ar" ? p.nameAr : p.nameEn}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {/* 3. How much */}
          <div className="grid gap-3 sm:grid-cols-2">
            {(kind === "flash" || kind === "cart_percent") && (
              <div className="sm:col-span-2">
                <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.percent")}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PERCENT_PRESETS.map((p) => (
                    <Chip key={p} on={Number(percent) === p} onClick={() => setPercent(String(p))}>
                      {p}%
                    </Chip>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={percent}
                    onChange={(e) => setPercent(e.target.value)}
                    aria-label={t("offer.percent")}
                    className="dash-input h-9 w-20 text-center"
                  />
                </div>
              </div>
            )}
            {kind === "bundle" && (
              <>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.buyQty")}</span>
                  <input type="number" min={1} value={buyQty} onChange={(e) => setBuyQty(e.target.value)} className="dash-input" />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.freeQty")}</span>
                  <input type="number" min={1} value={freeQty} onChange={(e) => setFreeQty(e.target.value)} className="dash-input" />
                </label>
              </>
            )}
            {(kind === "cart_percent" || kind === "cart_delivery") && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.minCart")}</span>
                <input type="number" min={0} value={minCart} onChange={(e) => setMinCart(e.target.value)} className="dash-input" />
              </label>
            )}
            {kind === "cart_delivery" && (
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.deliveryFee")}</span>
                <input type="number" min={0} value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} className="dash-input" />
              </label>
            )}
          </div>

          {/* 4. Until when */}
          <div>
            <span className="mb-1.5 block text-xs font-bold text-ink-2">
              {t("offer.endsAt")}
              {kind !== "flash" && <span className="ms-1 font-semibold text-ink-3">({t("offer.optional")})</span>}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {DURATIONS.map((d) => (
                <Chip key={d.key} on={false} onClick={() => setEndsAt(toLocalInput(durationEnd(d.ms)))}>
                  {t(d.key)}
                </Chip>
              ))}
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                dir="ltr"
                aria-label={t("offer.endsAt")}
                className="dash-input h-9 w-auto min-w-[13rem] flex-1 text-start"
              />
            </div>
          </div>

          {/* 5. Titles — written for them, editable */}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.titleAr")}</span>
              <input
                value={shownTitleAr}
                onChange={(e) => {
                  if (!titleTouched) setTitleEn(suggested.en);
                  setTitleTouched(true);
                  setTitleAr(e.target.value);
                }}
                className="dash-input"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("offer.titleEn")}</span>
              <input
                value={shownTitleEn}
                onChange={(e) => {
                  if (!titleTouched) setTitleAr(suggested.ar);
                  setTitleTouched(true);
                  setTitleEn(e.target.value);
                }}
                dir="ltr"
                className="dash-input text-start"
              />
            </label>
          </div>
          {!titleTouched && <p className="-mt-2 text-[11px] text-ink-3">{t("offer.titleAuto")}</p>}

          {error && (
            <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={pending}
            className="tap cta rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition disabled:opacity-60"
          >
            {pending ? "…" : t("offer.create")}
          </button>
        </form>
      )}

      {/* Filters */}
      {offers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-2 px-5 py-3">
          <div role="tablist" className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={`tap inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  filter === f.id ? "bg-ink text-surface" : "text-ink-2 hover:bg-surface-2"
                }`}
              >
                {t(f.key)}
                <span className="tabular-nums opacity-60">{counts[f.id]}</span>
              </button>
            ))}
          </div>
          {counts.ended > 0 && (
            <ConfirmButton
              icon={<Trash size={14} />}
              label={`${t("offer.clearEnded")} (${counts.ended})`}
              confirmLabel={t("dash.confirmDelete")}
              onConfirm={clearEnded}
              disabled={pending}
            />
          )}
        </div>
      )}

      {notice && (
        <p role="alert" className="mx-5 mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
          {notice}
        </p>
      )}

      {/* Offers list */}
      {offers.length === 0 ? (
        <p className="p-8 text-center text-sm text-ink-3">{t("offer.empty")}</p>
      ) : listed.length === 0 ? (
        <p className="p-8 text-center text-sm text-ink-3">{t("offer.filterEmpty")}</p>
      ) : (
        <ul className="divide-y divide-line-2">
          {list.visible.map((o, i) => {
            const kindMeta = KINDS.find((k) => k.id === o.kind);
            const status = statusOf(o, now);
            const prod = o.productId ? products.find((p) => p.id === o.productId) : undefined;
            const cat = o.categoryCode ? categories.find((c) => c.code === o.categoryCode) : undefined;
            const isScoped = o.kind === "flash" || o.kind === "bundle";
            const reveal = revealedRow(list, i);
            return (
              // Title and details take the row; the two controls stay pinned
              // to its end; status, countdown and scope sit under the title as
              // chips. On a phone this keeps the title readable instead of
              // squeezing it to a few letters between five pills.
              <li
                key={o.id}
                className={`flex items-start gap-3 p-4 sm:px-5 ${reveal.className ?? ""} ${
                  status === "ended" ? "opacity-70" : ""
                }`}
                style={reveal.style}
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
                  {kindMeta && <kindMeta.icon size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-bold leading-snug text-ink">
                    {lang === "ar" ? o.titleAr : o.titleEn}
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-ink-3">
                    {kindMeta ? t(kindMeta.key) : o.kind} · {describe(o)}
                    {isScoped && o.scope === "product" && prod && (
                      <> · {lang === "ar" ? prod.nameAr : prod.nameEn}</>
                    )}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                        status === "ended"
                          ? "bg-surface-2 text-ink-3"
                          : status === "live"
                            ? "bg-emerald-500/12 text-emerald-600"
                            : "bg-amber-500/12 text-amber-600"
                      }`}
                    >
                      {status === "ended" ? t("offer.expired") : status === "live" ? t("offer.live") : t("offer.off")}
                    </span>
                    {isScoped && o.scope !== "product" && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent-2-soft px-2.5 py-1 text-[10px] font-bold text-accent-2">
                        {o.scope === "all" ? <Layers size={11} /> : <Grid size={11} />}
                        {o.scope === "all"
                          ? t("offer.scope.allProducts")
                          : `${t("offer.scope.category")}: ${targetName("category", lang, cat, undefined)}`}
                      </span>
                    )}
                    {o.endsAt && status !== "ended" && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-2.5 py-1 text-[10px] font-bold text-brand">
                        {t("offer.endsIn")} <Countdown endsAt={o.endsAt} />
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5 pt-1.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={o.active}
                  aria-label={o.active ? t("offer.live") : t("offer.off")}
                  onClick={() => toggle(o)}
                  className={`tap relative h-6 w-11 shrink-0 rounded-full transition ${
                    o.active ? "bg-emerald-500" : "bg-surface-3"
                  }`}
                >
                  <span
                    className={`absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                      o.active ? "translate-x-5 rtl:-translate-x-5" : ""
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => remove(o.id)}
                  aria-label={t("offer.delete")}
                  className="tap grid h-9 w-9 shrink-0 place-items-center rounded-lg text-ink-3 transition hover:bg-red-500/10 hover:text-red-500"
                >
                  <Trash size={15} />
                </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ListMore c={list} showAll={t("list.showAll")} collapseLabel={t("list.collapse")} />
    </section>
  );
}
