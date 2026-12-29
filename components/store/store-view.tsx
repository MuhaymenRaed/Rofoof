"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useStore } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { ProductCard } from "@/components/ui/product-card";
import { CustomOrderCard } from "@/components/store/custom-order-card";
import { ManualOrderCard } from "@/components/store/manual-order-card";
import { FilterPanel } from "@/components/store/filter-panel";
import { ChipRow, QuickPicks } from "@/components/ui/chip-row";
import { SectionHero } from "@/components/sections/section-hero";
import { useSectionHeroes } from "@/components/sections/use-section-heroes";
import { ProductEditorModal } from "@/components/dashboard/product-editor-modal";
import { FilterManagerModal } from "@/components/store/filter-manager-modal";
import { Search, Sliders, X, ChevronEnd, Plus } from "@/components/icons";
import {
  DEFAULT_MAX_PRICE,
  MAX_PRICE,
  MIN_PRICE,
  lowestPrice,
  splitCategoryGroups,
} from "@/lib/products";
import {
  chipsFor,
  clearRow,
  openSections,
  pickedIn,
  pressChip,
  pressPart,
  pressWhole,
  rowFilter,
  type Picked,
} from "@/lib/filters";
import { STORE_SECTION, emptySectionStyle, layeredStyle, subSection, type SectionStyle } from "@/lib/sections";
import { fuzzyMatch } from "@/lib/search";
import { useDebouncedUrlValue } from "@/lib/hooks/use-debounced-url-value";
import { offerSections, openAtOnce, useOpenSections } from "@/lib/hooks/use-page-style";
import {
  parseIntParam,
  parseListParam,
  parseNumberParam,
  showQuery,
  toggleInList,
  withParams,
  type ParamValue,
} from "@/lib/url-params";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { DictKey } from "@/lib/i18n";

// Admins only, and only once they press the pencil.
const SectionEditorModal = dynamic(
  () => import("@/components/dashboard/section-editor-modal").then((m) => m.SectionEditorModal),
  { ssr: false },
);

type CSSVars = React.CSSProperties & Record<string, string>;
type Sort = "popular" | "priceAsc" | "priceDesc" | "newest";

const SORT_OPTIONS: { id: Sort; key: DictKey }[] = [
  { id: "popular", key: "sort.popular" },
  { id: "newest", key: "sort.newest" },
  { id: "priceAsc", key: "sort.priceAsc" },
  { id: "priceDesc", key: "sort.priceDesc" },
];

const DEFAULT_SORT: Sort = "popular";

/** Rank given to a product with no sales, so it sorts after every ranked one. */
const UNRANKED = Number.MAX_SAFE_INTEGER;

/** The two rows of filters: what a thing is, and what it is about. */
const TYPE_ROW = { "--c": "var(--brand)" } as CSSVars;
const THEME_ROW = { "--c": "var(--accent-2)", "--c-ink": "var(--accent-2-ink)" } as CSSVars;

/**
 * The storefront catalogue: a section page over every section at once, with the
 * same banner, and two rows of filters instead of one.
 *
 * Filtering stays 100% client-side (the whole catalogue is already in the store
 * provider), but every SHAREABLE filter lives in the URL rather than in local
 * state — so a link carries the exact view, refresh keeps it, and back/forward
 * work for free. Only genuinely local UI (open dropdown, per-page preference)
 * stays in React state.
 *
 * Categories are shown in two rows — product type and theme — and every
 * filter group is multi-select: OR within a group, AND across groups. So
 * (stickers OR posters) AND (anime OR games) AND the side panel's fandom,
 * waterproof and price. Results come from a single pass over the unique product
 * list, so an item matching two selected filters still appears exactly once.
 *
 * With one section picked the page is that section's: its name and picture on
 * the banner, its falling shapes, its music (lib/filters.ts, openSections).
 */
export function StoreView({
  popularity = [],
}: {
  /** product ids by units ordered, most first — see getPopularityRanking() */
  popularity?: string[];
}) {
  const { t, lang, products, categories, subcategories, fandoms, sectionStyles } = useStore();
  const { isAdmin, ready } = useAuth();
  // Read from the URL here (not on the server) so /store stays prerenderable.
  const searchParams = useSearchParams();

  const [addOpen, setAddOpen] = useState(false);
  const [filtersManagerOpen, setFiltersManagerOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [styling, setStyling] = useState(false);
  /** looks the admin just saved, until the page arrives with them */
  const [saved, setSaved] = useState<Record<string, SectionStyle>>({});

  /* ----------------------- filters, derived from the URL ------------------ */

  const knownCategories = useMemo(() => new Set(categories.map((c) => c.code)), [categories]);
  const knownFandoms = useMemo(() => new Set(fandoms.map((f) => f.code)), [fandoms]);

  /**
   * The two rows. Both live in the SAME `category` URL param — the grouping is a
   * property of the taxonomy, not of the link — so every URL shared before the
   * split, every home-page chip and every "show all" rail button keeps working
   * untouched.
   */
  const { types: typeCats, themes: themeCats } = useMemo(
    () => splitCategoryGroups(categories),
    [categories],
  );
  const typeCodes = useMemo(() => new Set(typeCats.map((c) => c.code)), [typeCats]);
  /**
   * Anything that isn't a known product type belongs to the theme row — the
   * same rule defaultCategoryGroup() applies server-side. A code we can't place
   * (an orphaned subfilter, a category deleted mid-session) then still filters,
   * instead of falling between the two rows and being silently ignored.
   */
  const isType = useCallback((code: string) => typeCodes.has(code), [typeCodes]);
  const isTheme = useCallback((code: string) => !typeCodes.has(code), [typeCodes]);
  /** subcategory code → its parent category code */
  const subParent = useMemo(
    () => new Map(subcategories.map((s) => [s.code, s.categoryCode])),
    [subcategories],
  );

  // `cat` is the legacy single-category param — still honoured so links shared
  // before multi-select (and the home page chips) keep working.
  const activeCategories = useMemo(() => {
    const raw = parseListParam(searchParams.get("category") ?? searchParams.get("cat"));
    // Drop codes that no longer exist instead of showing an empty store.
    return knownCategories.size > 0 ? raw.filter((c) => knownCategories.has(c)) : raw;
  }, [searchParams, knownCategories]);

  // Any KNOWN subcategory counts, even when its parent chip isn't selected —
  // a subfilter can stand on its own (see rowFilter).
  const activeSubcategories = useMemo(() => {
    const raw = parseListParam(searchParams.get("subcategory"));
    if (subParent.size === 0) return raw;
    return raw.filter((code) => subParent.has(code));
  }, [searchParams, subParent]);

  const picked = useMemo<Picked>(
    () => ({ category: activeCategories, subcategory: activeSubcategories }),
    [activeCategories, activeSubcategories],
  );
  const pickedTypes = useMemo(() => pickedIn(picked, isType, subParent), [picked, isType, subParent]);
  const pickedThemes = useMemo(() => pickedIn(picked, isTheme, subParent), [picked, isTheme, subParent]);

  const activeFandoms = useMemo(() => {
    const raw = parseListParam(searchParams.get("fandom"));
    return knownFandoms.size > 0 ? raw.filter((f) => knownFandoms.has(f)) : raw;
  }, [searchParams, knownFandoms]);

  const waterproof = searchParams.get("waterproof") === "true";

  const urlMaxPrice = useMemo(
    () =>
      parseNumberParam(searchParams.get("maxPrice"), {
        min: MIN_PRICE,
        max: MAX_PRICE,
        fallback: DEFAULT_MAX_PRICE,
      }),
    [searchParams],
  );

  const sort = useMemo<Sort>(() => {
    const raw = searchParams.get("sort");
    return SORT_OPTIONS.some((o) => o.id === raw) ? (raw as Sort) : DEFAULT_SORT;
  }, [searchParams]);

  const urlSearch = useMemo(
    () => (searchParams.get("search") ?? searchParams.get("q") ?? "").trim(),
    [searchParams],
  );

  const urlPage = useMemo(() => parseIntParam(searchParams.get("page"), 1), [searchParams]);

  /** product id → its place in the units-sold ranking (0 = best seller). */
  const popularityRank = useMemo(
    () => new Map(popularity.map((id, i) => [id, i])),
    [popularity],
  );

  /* --------------------------- writing to the URL ------------------------- */

  /**
   * Patch the query string. Any filter change drops `page` (a new result set
   * always starts at page 1) unless the patch sets the page itself.
   * `replace` avoids a history entry for continuous inputs.
   */
  const applyFilters = useCallback(
    (patch: Record<string, ParamValue>, opts?: { replace?: boolean }) =>
      showQuery(withParams(searchParams, { page: null, ...patch }), opts),
    [searchParams],
  );

  /** The next page starts at its first row, not where the last one ended. */
  const resultsRef = useRef<HTMLDivElement>(null);
  function turnPage(page: number) {
    applyFilters({ page: page > 1 ? page : null });
    resultsRef.current?.scrollIntoView({ behavior: "instant", block: "start" });
  }

  // Continuous inputs: instant locally, written to the URL once the user pauses.
  const [searchInput, setSearchInput] = useDebouncedUrlValue(
    urlSearch,
    useCallback(
      (value: string) => applyFilters({ search: value.trim() || null }, { replace: true }),
      [applyFilters],
    ),
  );
  const [priceInput, setPriceInput] = useDebouncedUrlValue(
    urlMaxPrice,
    useCallback(
      (value: number) =>
        applyFilters(
          { maxPrice: value === DEFAULT_MAX_PRICE ? null : value },
          { replace: true },
        ),
      [applyFilters],
    ),
  );

  /** The sections open when these are the filters: what the page looks and sounds like. */
  const layersOf = useCallback(
    (p: Picked) => openSections(pickedIn(p, isTheme, subParent), pickedIn(p, isType, subParent), subParent),
    [isTheme, isType, subParent],
  );

  // `cat` is cleared alongside: it is the legacy single-category key, and an
  // empty `category` drops out of the URL entirely — leaving a stale `cat`
  // behind to resurface as the filter the shopper had just switched off.
  const applyPicked = (next: Picked) => {
    openAtOnce(layersOf(next));
    applyFilters({ category: next.category, cat: null, subcategory: next.subcategory });
  };

  /** The side panel's filters (fandom / waterproof / price) back to defaults. */
  function clearFilters() {
    setPriceInput(DEFAULT_MAX_PRICE);
    applyFilters({ fandom: null, waterproof: null, maxPrice: null });
  }

  /** The empty-state reset — everything, including search and categories. */
  function clearEverything() {
    setSearchInput("");
    setPriceInput(DEFAULT_MAX_PRICE);
    applyFilters({
      category: null,
      cat: null,
      subcategory: null,
      fandom: null,
      waterproof: null,
      maxPrice: null,
      search: null,
      q: null,
    });
  }

  const hasActiveFilters =
    activeFandoms.length > 0 || waterproof || urlMaxPrice !== DEFAULT_MAX_PRICE;

  /* ------------------------------- searching ------------------------------ */

  // DB-side typo-tolerant match ids (Postgres pg_trgm). Augments the instant
  // client fuzzy match so nothing is ever slower or missing — the client result
  // shows immediately and the RPC fills in extra matches when it returns.
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [dbMatchIds, setDbMatchIds] = useState<Set<string> | null>(null);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const q = urlSearch;
    setDbMatchIds(null); // reset instantly; client fuzzy covers the gap
    if (q.length < 2) return;
    let active = true;
    const id = setTimeout(async () => {
      const { data, error } = await supabase.rpc("search_products", { search_term: q });
      if (!active || error || !data) return;
      setDbMatchIds(new Set((data as { id: string }[]).map((r) => r.id)));
    }, 250);
    return () => {
      active = false;
      clearTimeout(id);
    };
  }, [urlSearch, supabase]);
  /* eslint-enable react-hooks/set-state-in-effect */

  /* ------------------------------- results -------------------------------- */

  /**
   * Both rows at once: OR inside each, AND between them.
   *
   *   stickers                     → every sticker
   *   stickers + gaming            → gaming stickers only
   *   posters, brooches + gaming, football
   *                                → posters and brooches about games or football
   *   gaming (no type chosen)      → every sticker, poster, brooch and medal
   *                                  that is about games
   */
  const { matchesType, matchesTheme } = useMemo(
    () => ({ matchesType: rowFilter(pickedTypes, subParent), matchesTheme: rowFilter(pickedThemes, subParent) }),
    [pickedTypes, pickedThemes, subParent],
  );

  const filtered = useMemo(() => {
    const q = urlSearch;
    const list = products.filter((p) => {
      // Category/subcategory first; fandom, waterproof, price and search then
      // narrow that selection further (AND).
      if (!matchesType(p) || !matchesTheme(p)) return false;
      if (activeFandoms.length > 0 && !activeFandoms.some((f) => p.fandoms.includes(f))) {
        return false;
      }
      if (waterproof && !p.waterproof) return false;
      if (lowestPrice(p) > urlMaxPrice) return false;
      if (q) {
        // Match if EITHER the instant client fuzzy matcher OR the Postgres
        // trigram RPC accepts it — the DB catches typos the client misses.
        const haystack = `${p.nameAr} ${p.nameEn} ${p.subAr} ${p.subEn} ${p.tags.join(" ")}`;
        if (!fuzzyMatch(q, haystack) && !dbMatchIds?.has(p.id)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      switch (sort) {
        case "priceAsc":
          return lowestPrice(a) - lowestPrice(b);
        case "priceDesc":
          return lowestPrice(b) - lowestPrice(a);
        case "newest":
          // When the row was CREATED, newest first — the same signal the home
          // page's "وصل حديثاً" rail uses. Deliberately not the admin's manual
          // sort_order (which is curation, not age) and not any edit: fixing a
          // typo in a year-old product must not make it new again.
          return b.createdAt.localeCompare(a.createdAt);
        default:
          // "Popular" = units actually ordered, most first. Anything that has
          // never sold has no place in that ranking, so it sorts below all of
          // it, by the admin's curated order as before.
          return (
            (popularityRank.get(a.id) ?? UNRANKED) - (popularityRank.get(b.id) ?? UNRANKED) ||
            b.order - a.order
          );
      }
    });
  }, [
    products,
    matchesType,
    matchesTheme,
    activeFandoms,
    waterproof,
    urlMaxPrice,
    urlSearch,
    sort,
    dbMatchIds,
    popularityRank,
  ]);

  // Each row's chips are what the OTHER row leaves to find: with stickers picked,
  // the subjects are the ones that have stickers, each with how many. That is how
  // the two narrow each other, said without a sentence of explanation.
  const typeChips = useMemo(
    () => chipsFor(typeCats, subcategories, products.filter(matchesTheme), pickedTypes, lang),
    [typeCats, subcategories, products, matchesTheme, pickedTypes, lang],
  );
  const themeChips = useMemo(
    () => chipsFor(themeCats, subcategories, products.filter(matchesType), pickedThemes, lang),
    [themeCats, subcategories, products, matchesType, pickedThemes, lang],
  );

  /* ------------------------------- the look ------------------------------- */

  const { heroOf } = useSectionHeroes(popularity);
  const layers = useMemo(() => layersOf(picked), [layersOf, picked]);
  useOpenSections(layers, searchParams.toString());
  /** the section whose name is on the banner: the store's own until one is picked */
  const shownSection = layers.at(-1) ?? STORE_SECTION;
  const hero = useMemo(() => heroOf(shownSection)!, [heroOf, shownSection]);
  const styles = { ...sectionStyles, ...saved };
  const styleOf = (code: string) => styles[code] ?? emptySectionStyle(code);

  /* ------------------------------ pagination ------------------------------ */

  // Per-page count: default 20 on phones, 32 on large screens, and the shopper
  // can override it. Device-specific, so it stays out of the shareable URL.
  const [pageSize, setPageSize] = useState(20);
  const pickedPageSize = useRef(false);
  useEffect(() => {
    if (pickedPageSize.current) return;
    setPageSize(window.matchMedia("(min-width: 1024px)").matches ? 32 : 20);
  }, []);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  // A `page` beyond the result set (stale link, smaller page size) clamps in.
  const current = Math.min(urlPage, totalPages);
  const pageItems = filtered.slice((current - 1) * pageSize, current * pageSize);

  const admin = ready && isAdmin;

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6" style={{ "--c": hero.accent } as CSSVars}>
      <SectionHero
        {...hero}
        code={shownSection}
        sectionStyle={layeredStyle(styles, STORE_SECTION, layers)}
        onEdit={admin ? () => setStyling(true) : undefined}
      />

      {/* Everything that narrows the catalogue. The tour spotlights the search and
          the two rows separately (#tour-toolbar, #tour-categories), so each stop is
          two sentences about the thing it is lighting up. */}
      <div>
        <div id="tour-toolbar" className="mt-5 flex items-center gap-2.5">
          <div className="relative min-w-0 flex-1">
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
              className="h-11 w-full rounded-full border border-line bg-surface ps-10 pe-9 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-brand"
            />
          </div>

          {/* Filter toggle */}
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className={`tap flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold transition ${
              filtersOpen || hasActiveFilters
                ? "border-brand bg-brand-soft text-brand"
                : "border-line bg-surface text-ink-2 hover:border-brand hover:text-brand"
            }`}
          >
            <Sliders size={17} />
            {t("store.filter")}
            {hasActiveFilters && <span className="h-1.5 w-1.5 rounded-full bg-brand" />}
          </button>
        </div>

        {/* Admin shortcuts — two equal buttons on phones, inline-right on desktop */}
        {admin && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="tap cta flex items-center justify-center gap-2 rounded-xl border border-dashed border-brand/50 bg-brand-soft px-4 py-2.5 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
            >
              <Plus size={17} />
              {t("dash.newProduct")}
            </button>
            <button
              type="button"
              onClick={() => setFiltersManagerOpen(true)}
              className="tap cta flex items-center justify-center gap-2 rounded-xl border border-dashed border-brand/50 bg-brand-soft px-4 py-2.5 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
            >
              <Sliders size={17} />
              {t("store.manageFilters")}
            </button>
          </div>
        )}

        {/* The categories in two rows, because "stickers" and "games" aren't the
            same kind of choice: one says what a thing is, the other what it is
            about, and the two together find game stickers. */}
        <div id="tour-categories" className="mt-5 space-y-3">
          <QuickPicks picked={picked} onPick={applyPicked}>
            {(shown, pick) =>
              (
                [
                  { label: "store.groupType", chips: typeChips, inRow: isType, style: TYPE_ROW },
                  { label: "store.groupTheme", chips: themeChips, inRow: isTheme, style: THEME_ROW },
                ] as const
              ).map((row) => {
                const on = pickedIn(shown, row.inRow, subParent);
                return (
                  <ChipRow
                    key={row.label}
                    label={t(row.label)}
                    allLabel={t("cat.all")}
                    partsLabel={t("store.subcategory")}
                    chips={row.chips}
                    active={[...on.category, ...on.subcategory]}
                    onToggle={(code) => pick(pressChip(shown, code, subParent))}
                    onClear={() => pick(clearRow(shown, row.inRow, subParent))}
                    onPart={(code) => pick(pressPart(shown, code, subParent))}
                    onWhole={(code) => pick(pressWhole(shown, code, subParent))}
                    onList={(parts) => offerSections(parts.map(subSection))}
                    style={row.style}
                  />
                );
              })
            }
          </QuickPicks>
        </div>
      </div>

      {/* Result count, and the order they come in */}
      <div ref={resultsRef} className="mt-4 flex scroll-mt-28 items-center justify-between gap-3">
        <p className="text-xs font-semibold tabular-nums text-ink-3">
          {filtered.length} {t("store.results")}
        </p>
        <label className="relative">
          <span className="sr-only">{t("store.sort")}</span>
          <select
            value={sort}
            onChange={(e) => applyFilters({ sort: e.target.value === DEFAULT_SORT ? null : e.target.value })}
            className="tap h-10 cursor-pointer appearance-none rounded-full border border-line bg-surface ps-4 pe-9 text-[13px] font-semibold text-ink-2 outline-none transition hover:border-brand focus:border-brand"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {t(o.key)}
              </option>
            ))}
          </select>
          <span className="pointer-events-none absolute inset-y-0 end-3.5 grid place-items-center text-ink-3">▾</span>
        </label>
      </div>

      {/* Content */}
      <div className="mt-3 flex gap-5">
        <div className="min-w-0 flex-1">
          {filtered.length === 0 ? (
            <div className="grid place-items-center rounded-2xl border border-dashed border-line bg-surface py-20 text-center">
              <span className="grid h-14 w-14 place-items-center rounded-full bg-brand-soft text-brand">
                <Search size={26} />
              </span>
              <p className="mt-3 font-bold text-ink">{t("store.empty")}</p>
              <p className="mt-1 text-sm text-ink-3">{t("store.emptyHint")}</p>
              <button
                type="button"
                onClick={clearEverything}
                className="tap cta mt-4 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition"
              >
                {t("store.clear")}
              </button>
            </div>
          ) : (
            <>
              <div
                id="tour-catalog"
                // Keyed on the page AND on how many are found, so the stagger
                // replays whenever the contents actually change — paging or
                // filtering then reads as a new set arriving rather than the
                // old one silently swapping underneath. React remounts the
                // grid, which is what restarts the animation. Not on how many
                // are SHOWN: a wide screen goes from 20 to 32 right after the
                // page opens, and drew every card twice.
                key={`${current}:${Math.min(filtered.length, 20)}`}
                className="stagger grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4"
              >
                {current === 1 && (
                  <>
                    <CustomOrderCard />
                    {/* Renders nothing for a customer — see ManualOrderCard */}
                    <ManualOrderCard />
                  </>
                )}
                {pageItems.map((p, i) => (
                  <ProductCard key={p.id} productId={p.id} priority={current === 1 && i < 2} />
                ))}
              </div>

              {/* Pagination + per-page control — always at the bottom of the
                  cards. The prev/next arrows stay put (disabled at the edges)
                  so the control is consistent even on a single page. */}
              <div className="mt-10 flex flex-col items-center gap-4 border-t border-line-2 pt-6">
                <Pagination
                  current={current}
                  totalPages={totalPages}
                  onChange={turnPage}
                  prevLabel={t("store.prev")}
                  nextLabel={t("store.next")}
                />
                <label className="flex items-center gap-2 text-[11px] font-semibold text-ink-3">
                  {t("store.perPage")}
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      pickedPageSize.current = true;
                      setPageSize(Number(e.target.value));
                      // A different page size means a different page 1.
                      if (urlPage > 1) applyFilters({}, { replace: true });
                    }}
                    className="tap cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink-2 outline-none transition hover:border-brand focus:border-brand"
                  >
                    {[20, 32, 48, 96].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          )}
        </div>

        {/* Backdrop (mobile) */}
        {filtersOpen && (
          <div
            onClick={() => setFiltersOpen(false)}
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
          />
        )}

        {/* Filter panel: inline column on lg, slide-over on mobile. Hidden once
            it is out of view, or its shadow leaks along the edge of the page. */}
        <aside
          className={`fixed inset-y-0 end-0 z-40 w-80 max-w-[85%] overflow-y-auto bg-surface p-5 shadow-2xl transition-[translate,visibility] duration-300 lg:static lg:z-auto lg:w-64 lg:max-w-none lg:shrink-0 lg:overflow-visible lg:bg-transparent lg:p-0 lg:shadow-none ${
            filtersOpen
              ? "translate-x-0 lg:block"
              : "invisible ltr:translate-x-full rtl:-translate-x-full lg:hidden"
          }`}
        >
          <div className="lg:sticky lg:top-24">
            <FilterPanel
              fandoms={activeFandoms}
              waterproof={waterproof}
              maxPrice={priceInput}
              onFandom={(code) => applyFilters({ fandom: toggleInList(activeFandoms, code) })}
              onClearFandoms={() => applyFilters({ fandom: null })}
              onWaterproof={(v) => applyFilters({ waterproof: v })}
              onMaxPrice={setPriceInput}
              onClear={clearFilters}
              onClose={() => setFiltersOpen(false)}
              hasActive={hasActiveFilters}
            />
          </div>
        </aside>
      </div>

      {admin && (
        <>
          <ProductEditorModal
            open={addOpen}
            onClose={() => setAddOpen(false)}
          />
          <FilterManagerModal
            open={filtersManagerOpen}
            onClose={() => setFiltersManagerOpen(false)}
          />
          {styling && (
            <SectionEditorModal
              name={hero.title}
              saved={styleOf(shownSection)}
              under={layers.length > 1 ? styleOf(layers[0]) : undefined}
              hero={hero}
              onClose={() => setStyling(false)}
              onSaved={(style) => {
                setStyling(false);
                setSaved((prev) => ({ ...prev, [style.code]: style }));
              }}
            />
          )}
        </>
      )}
    </div>
  );
}

function Pagination({
  current,
  totalPages,
  onChange,
  prevLabel,
  nextLabel,
}: {
  current: number;
  totalPages: number;
  onChange: (page: number) => void;
  prevLabel: string;
  nextLabel: string;
}) {
  const pages: (number | "…")[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - current) <= 1) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== "…") {
      pages.push("…");
    }
  }

  const btn =
    "tap grid h-9 min-w-9 place-items-center rounded-lg border px-3 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <nav className="flex items-center justify-center gap-1.5" aria-label="pagination">
      <button
        type="button"
        onClick={() => onChange(current - 1)}
        disabled={current === 1}
        className={`${btn} border-line bg-surface text-ink-2 hover:border-brand hover:text-brand`}
        aria-label={prevLabel}
      >
        <span className="rtl:rotate-180">
          <ChevronEnd size={16} />
        </span>
      </button>

      {pages.map((p, i) =>
        p === "…" ? (
          <span key={`gap-${i}`} className="px-1 text-ink-3">
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            onClick={() => onChange(p)}
            aria-current={p === current ? "page" : undefined}
            className={`${btn} ${
              p === current
                ? "border-brand bg-brand text-white"
                : "border-line bg-surface text-ink-2 hover:border-brand hover:text-brand"
            }`}
          >
            {p}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(current + 1)}
        disabled={current === totalPages}
        className={`${btn} border-line bg-surface text-ink-2 hover:border-brand hover:text-brand`}
        aria-label={nextLabel}
      >
        <span className="ltr:rotate-180">
          <ChevronEnd size={16} />
        </span>
      </button>
    </nav>
  );
}
