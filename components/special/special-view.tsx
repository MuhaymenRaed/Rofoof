"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { CategoryFilterGroup } from "@/components/store/category-filter-group";
import { SectionHero } from "@/components/sections/section-hero";
import { SpecialCard } from "@/components/special/special-card";
import { Heart, Package, Plus, Search, Sliders, X } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { fuzzyMatch } from "@/lib/search";
import { KIND_KEY, lowestSpecialPrice, SPECIAL_KINDS, type SpecialProduct } from "@/lib/special";
import { useDebouncedUrlValue } from "@/lib/hooks/use-debounced-url-value";
import { parseListParam, parseNumberParam, toggleInList, withParams, type ParamValue } from "@/lib/url-params";
import type { DictKey } from "@/lib/i18n";

// Each window loads the first time it is needed: the order window brings the
// image encoder and uploader with it, and a shopper just looking around should
// not pay for either.
const SpecialModal = dynamic(() => import("@/components/special/special-modal").then((m) => m.SpecialModal), {
  ssr: false,
});
const SpecialEditorModal = dynamic(
  () => import("@/components/dashboard/special-editor-modal").then((m) => m.SpecialEditorModal),
  { ssr: false },
);

type Sort = "recommended" | "newest" | "priceAsc" | "priceDesc";
const SORTS: { id: Sort; key: DictKey }[] = [
  { id: "recommended", key: "special.sort.recommended" },
  { id: "newest", key: "sort.newest" },
  { id: "priceAsc", key: "sort.priceAsc" },
  { id: "priceDesc", key: "sort.priceDesc" },
];

/** Category icons for the kinds, so the box reads like the store's. */
const KIND_ICON = { sticker: "sticker", brooch: "hexagon", medal: "cube", poster: "photo" } as const;

const KIND_BOX_ICON = <Package size={15} />;
const THEME_BOX_ICON = <Heart size={15} />;
const NO_SUBS = new Map<string, never[]>();
const NONE: string[] = [];
const noop = () => {};
const noLabel = (code: string) => code;

/**
 * /special — the shop's custom products. The same tools as the store (two filter
 * boxes, search, sort, price) over a different shelf: every card opens an order
 * window where the customer sends their own pictures.
 *
 * Filters live in the URL, as in the store, so a link carries the exact view —
 * `/special?kind=sticker` is a shareable "order your stickers" — and `?open=<id>`
 * opens one product's window straight away, for a message or a post.
 */
export function SpecialView() {
  const { t, lang, specialProducts, categories } = useCatalog();
  const { isAdmin, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [openId, setOpenId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  /** undefined = closed, null = a new product, otherwise the one being edited */
  const [editing, setEditing] = useState<SpecialProduct | null | undefined>(undefined);

  const admin = ready && isAdmin;
  const legacy = specialProducts.length > 0 && !!specialProducts[0].legacy;

  /* ------------------------------ from the URL ------------------------------ */

  const kinds = useMemo(
    () => parseListParam(params.get("kind")).filter((k) => (SPECIAL_KINDS as readonly string[]).includes(k)),
    [params],
  );
  const themes = useMemo(() => parseListParam(params.get("theme")), [params]);
  const search = (params.get("search") ?? "").trim();
  const sort = (SORTS.some((s) => s.id === params.get("sort")) ? params.get("sort") : "recommended") as Sort;

  const priceCeiling = useMemo(() => {
    const top = Math.max(0, ...specialProducts.map((p) => Math.max(p.price, p.priceSmall ?? 0)));
    return Math.max(1000, Math.ceil(top / 1000) * 1000);
  }, [specialProducts]);
  const urlMax = parseNumberParam(params.get("maxPrice"), { min: 0, max: priceCeiling, fallback: priceCeiling });

  const apply = useCallback(
    (patch: Record<string, ParamValue>, replace = false) => {
      const q = withParams(new URLSearchParams(params.toString()), patch);
      const url = q ? `${pathname}?${q}` : pathname;
      if (replace) router.replace(url, { scroll: false });
      else router.push(url, { scroll: false });
    },
    [params, pathname, router],
  );
  const [searchInput, setSearchInput] = useDebouncedUrlValue(
    search,
    useCallback((v: string) => apply({ search: v.trim() || null }, true), [apply]),
  );
  const [maxInput, setMaxInput] = useDebouncedUrlValue(
    urlMax,
    useCallback((v: number) => apply({ maxPrice: v >= priceCeiling ? null : v }, true), [apply, priceCeiling]),
  );

  const toggleKind = useCallback((k: string) => apply({ kind: toggleInList(kinds, k) }), [apply, kinds]);
  const toggleTheme = useCallback((c: string) => apply({ theme: toggleInList(themes, c) }), [apply, themes]);
  const clearKinds = useCallback(() => apply({ kind: null }), [apply]);
  const clearThemes = useCallback(() => apply({ theme: null }), [apply]);

  /* -------------------------------- results --------------------------------- */

  const kindChips = useMemo(
    () => {
      const present = new Set(specialProducts.map((p) => p.kind));
      return SPECIAL_KINDS.filter((k) => present.has(k)).map((k) => ({ code: k, label: t(KIND_KEY[k]), icon: KIND_ICON[k] }));
    },
    [specialProducts, t],
  );
  const themeChips = useMemo(() => {
    const used = new Set(specialProducts.flatMap((p) => p.categoryCodes));
    return categories
      .filter((c) => used.has(c.code))
      .map((c) => ({ code: c.code, label: lang === "ar" ? c.nameAr : c.nameEn, icon: c.icon }));
  }, [specialProducts, categories, lang]);

  const list = useMemo(() => {
    const found = specialProducts.filter((p) => {
      if (kinds.length > 0 && !kinds.includes(p.kind)) return false;
      if (themes.length > 0 && !themes.some((c) => p.categoryCodes.includes(c))) return false;
      if (lowestSpecialPrice(p) > urlMax) return false;
      if (search && !fuzzyMatch(search, `${p.nameAr} ${p.nameEn} ${p.descriptionAr} ${p.descriptionEn}`)) return false;
      return true;
    });
    if (sort === "newest") return [...found].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === "priceAsc") return [...found].sort((a, b) => lowestSpecialPrice(a) - lowestSpecialPrice(b));
    if (sort === "priceDesc") return [...found].sort((a, b) => lowestSpecialPrice(b) - lowestSpecialPrice(a));
    return found;
  }, [specialProducts, kinds, themes, urlMax, search, sort]);

  const hasFilters = kinds.length > 0 || themes.length > 0 || search !== "" || urlMax < priceCeiling;
  const openProduct =
    specialProducts.find((p) => p.id === openId) ??
    // The deep link, while it still names a live product.
    (openId === null ? specialProducts.find((p) => p.id === params.get("open")) : undefined);

  function closeWindow() {
    setOpenId("");
    if (params.get("open")) apply({ open: null }, true);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <SectionHero
        code="special"
        title={t("special.page.title")}
        tagline={t("special.page.tagline")}
        sheetArt
        accent={CUSTOM_ORDER_COLOR}
      />

      {/* How it works, in three glances */}
      <ol className="stagger mt-4 grid grid-cols-3 gap-2.5">
        {(["special.step1", "special.step2", "special.step3"] as const).map((key, i) => (
          <li key={key} className="rounded-2xl border border-line-2 bg-surface p-3 text-center sm:flex sm:items-center sm:gap-3 sm:text-start">
            <span
              className="mx-auto grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black text-white sm:mx-0"
              style={{ background: CUSTOM_ORDER_COLOR }}
            >
              {i + 1}
            </span>
            <span className="mt-1.5 block text-[11px] font-bold leading-snug text-ink-2 sm:mt-0 sm:text-xs">{t(key)}</span>
          </li>
        ))}
      </ol>

      {/* Toolbar */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <span className="pointer-events-none absolute inset-y-0 start-3.5 grid place-items-center text-ink-3">
            <Search size={17} />
          </span>
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              aria-label={t("aria.close")}
              className="tap absolute inset-y-0 end-3 grid place-items-center text-ink-3 hover:text-brand"
            >
              <X size={15} />
            </button>
          )}
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t("store.searchPlaceholder")}
            aria-label={t("store.searchPlaceholder")}
            className="h-11 w-full rounded-xl border border-line bg-surface ps-10 pe-9 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-brand"
          />
        </div>
        <label className="relative">
          <span className="sr-only">{t("store.sort")}</span>
          <select
            value={sort}
            onChange={(e) => apply({ sort: e.target.value === "recommended" ? null : e.target.value })}
            className="tap h-11 cursor-pointer appearance-none rounded-xl border border-line bg-surface ps-4 pe-9 text-sm font-semibold text-ink-2 outline-none transition hover:border-brand focus:border-brand"
          >
            {SORTS.map((s) => (
              <option key={s.id} value={s.id}>
                {t(s.key)}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-ink-3">▾</span>
        </label>
        <button
          type="button"
          onClick={() => setFiltersOpen((v) => !v)}
          aria-expanded={filtersOpen}
          className={`tap flex h-11 items-center gap-2 rounded-xl border px-4 text-sm font-bold transition ${
            filtersOpen || urlMax < priceCeiling
              ? "border-brand bg-brand-soft text-brand"
              : "border-line bg-surface text-ink-2 hover:border-brand hover:text-brand"
          }`}
        >
          <Sliders size={17} />
          {t("store.filter")}
        </button>
        {admin && (
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="tap cta flex h-11 items-center gap-2 rounded-xl border border-dashed border-brand/50 bg-brand-soft px-4 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
          >
            <Plus size={17} />
            {t("dash.special.new")}
          </button>
        )}
      </div>

      {/* Price range — one slider, so it opens in place instead of a drawer */}
      {filtersOpen && (
        <div className="mt-3 animate-settle rounded-2xl border border-line-2 bg-surface p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-bold text-ink-2">{t("special.maxPrice")}</p>
            <span className="text-sm font-extrabold tabular-nums" style={{ color: CUSTOM_ORDER_COLOR }}>
              {formatPrice(maxInput, lang)}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={priceCeiling}
            step={500}
            value={maxInput}
            onChange={(e) => setMaxInput(Number(e.target.value))}
            aria-label={t("special.maxPrice")}
            className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-surface-3 accent-brand"
          />
        </div>
      )}

      {/* Type and theme — the store's own two boxes: OR inside, AND between */}
      <div className={`stagger mt-4 grid gap-3 ${themeChips.length > 0 ? "lg:grid-cols-2" : ""}`}>
        <CategoryFilterGroup
          tone="brand"
          title={t("special.filter.kind")}
          hint={t("special.filter.kindHint")}
          icon={KIND_BOX_ICON}
          allLabel={t("cat.all")}
          chips={kindChips}
          active={kinds}
          subsByCat={NO_SUBS}
          activeSubcategories={NONE}
          subLabel={noLabel}
          subMenuLabel=""
          openMenuFor={null}
          onOpenMenu={noop}
          onToggle={toggleKind}
          onClearGroup={clearKinds}
          onToggleSub={noop}
          onClearSubsOf={noop}
        />
        {themeChips.length > 0 && (
          <CategoryFilterGroup
            tone="sky"
            title={t("special.filter.theme")}
            hint={t("special.filter.themeHint")}
            icon={THEME_BOX_ICON}
            allLabel={t("cat.all")}
            chips={themeChips}
            active={themes}
            subsByCat={NO_SUBS}
            activeSubcategories={NONE}
            subLabel={noLabel}
            subMenuLabel=""
            openMenuFor={null}
            onOpenMenu={noop}
            onToggle={toggleTheme}
            onClearGroup={clearThemes}
            onToggleSub={noop}
            onClearSubsOf={noop}
          />
        )}
      </div>

      <p className="mt-4 text-xs font-semibold text-ink-3">
        {list.length} {t("store.results")}
      </p>

      {list.length === 0 ? (
        <div className="mt-3 grid place-items-center rounded-2xl border border-dashed border-line bg-surface py-16 text-center">
          <p className="font-bold text-ink">{t("special.empty")}</p>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setMaxInput(priceCeiling);
                apply({ kind: null, theme: null, search: null, maxPrice: null });
              }}
              className="tap cta mt-4 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition"
              style={{ background: CUSTOM_ORDER_COLOR }}
            >
              {t("store.clear")}
            </button>
          )}
        </div>
      ) : (
        <div
          // Remounts with the results, so the stagger plays when they change.
          key={list.map((p) => p.id).join("|")}
          className="stagger mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
        >
          {list.map((p, i) => (
            <SpecialCard
              key={p.id}
              product={p}
              onOpen={(x) => setOpenId(x.id)}
              onEdit={admin && !legacy ? setEditing : undefined}
              priority={i < 2}
            />
          ))}
        </div>
      )}

      {openProduct && <SpecialModal key={openProduct.id} product={openProduct} onClose={closeWindow} />}
      {admin && editing !== undefined && (
        <SpecialEditorModal
          product={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => {
            setEditing(undefined);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
