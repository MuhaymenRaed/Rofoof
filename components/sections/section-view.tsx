"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { CategoryFilterGroup } from "@/components/store/category-filter-group";
import { ProductCard } from "@/components/ui/product-card";
import { SectionHero } from "@/components/sections/section-hero";
import { Heart, Package, Sliders, Sparkles } from "@/components/icons";
import { CUSTOM_ORDER_COLOR, lowestPrice, splitCategoryGroups } from "@/lib/products";
import { SECTION_PIECE, inSection } from "@/lib/sections";
import { TITLE_KEY } from "@/lib/special";
import { parseListParam, toggleInList, withParams, type ParamValue } from "@/lib/url-params";
import type { DictKey } from "@/lib/i18n";

type Sort = "popular" | "newest" | "priceAsc" | "priceDesc";
const SORTS: { id: Sort; key: DictKey }[] = [
  { id: "popular", key: "sort.popular" },
  { id: "newest", key: "sort.newest" },
  { id: "priceAsc", key: "sort.priceAsc" },
  { id: "priceDesc", key: "sort.priceDesc" },
];

/** Full rows at every column count the grid uses: two, three and four. */
const BATCH = 24;

const TYPE_ICON = <Package size={15} />;
const THEME_ICON = <Heart size={15} />;
const SUB_ICON = <Sliders size={15} />;
const NO_SUBS = new Map<string, never[]>();
const NONE: string[] = [];
const noop = () => {};
const noLabel = (code: string) => code;

/**
 * One section's own page (/section/<code>): its banner, its falling shapes and
 * its music, all set from Dashboard → Storefront, and everything it sells.
 *
 * Narrowed the other way round from the section itself: stickers by theme,
 * football by product type — the same OR-inside, AND-between rule as the store —
 * plus the section's own subfilters. All of it lives in the URL, so a link
 * carries the exact view.
 */
export function SectionView({
  code,
  popularity,
}: {
  code: string;
  /** product ids by units ordered, most first */
  popularity: string[];
}) {
  const { t, lang, products, categories, subcategories, specialProducts } = useCatalog();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [shown, setShown] = useState(BATCH);

  const category = categories.find((c) => c.code === code);
  const isType = category?.group === "type";
  const name = category ? (lang === "ar" ? category.nameAr : category.nameEn || category.nameAr) : t("nav.store");

  /** This section's shelf, best sellers first. */
  const shelf = useMemo(() => {
    const rank = new Map(popularity.map((id, i) => [id, i]));
    const at = (id: string) => rank.get(id) ?? Number.MAX_SAFE_INTEGER;
    return products
      .filter((p) => inSection(p, code))
      .sort((a, b) => at(a.id) - at(b.id) || b.order - a.order);
  }, [products, code, popularity]);
  const art = useMemo(() => shelf.flatMap((p) => (p.image ? [p.image] : [])).slice(0, 3), [shelf]);

  /* -------------------------------- filters --------------------------------- */

  const cross = useMemo(() => parseListParam(params.get("category")), [params]);
  const subs = useMemo(() => parseListParam(params.get("subcategory")), [params]);
  const sort = (SORTS.some((s) => s.id === params.get("sort")) ? params.get("sort") : "popular") as Sort;

  const apply = useCallback(
    (patch: Record<string, ParamValue>) => {
      const q = withParams(new URLSearchParams(params.toString()), patch);
      setShown(BATCH);
      router.push(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );
  const toggleCross = useCallback((c: string) => apply({ category: toggleInList(cross, c) }), [apply, cross]);
  const toggleSub = useCallback((c: string) => apply({ subcategory: toggleInList(subs, c) }), [apply, subs]);
  const clearCross = useCallback(() => apply({ category: null }), [apply]);
  const clearSubs = useCallback(() => apply({ subcategory: null }), [apply]);

  // Only the filters that would find something here.
  const crossChips = useMemo(() => {
    const { types, themes } = splitCategoryGroups(categories);
    return (isType ? themes : types)
      .filter((c) => shelf.some((p) => inSection(p, c.code)))
      .map((c) => ({ code: c.code, label: lang === "ar" ? c.nameAr : c.nameEn || c.nameAr, icon: c.icon }));
  }, [categories, isType, shelf, lang]);
  const subChips = useMemo(
    () =>
      subcategories
        .filter((s) => s.categoryCode === code && shelf.some((p) => p.subcategories.includes(s.code)))
        .map((s) => ({ code: s.code, label: lang === "ar" ? s.nameAr : s.nameEn || s.nameAr, icon: "grid" })),
    [subcategories, code, shelf, lang],
  );

  const list = useMemo(() => {
    const found = shelf.filter(
      (p) =>
        (cross.length === 0 || cross.some((c) => inSection(p, c))) &&
        (subs.length === 0 || subs.some((s) => p.subcategories.includes(s))),
    );
    if (sort === "newest") return [...found].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === "priceAsc") return [...found].sort((a, b) => lowestPrice(a) - lowestPrice(b));
    if (sort === "priceDesc") return [...found].sort((a, b) => lowestPrice(b) - lowestPrice(a));
    return found;
  }, [shelf, cross, subs, sort]);

  // "Order your own stickers" belongs beside the stickers, when it's on offer.
  const kind = SECTION_PIECE[code];
  const custom = kind && specialProducts.some((p) => p.kind === kind) ? kind : null;

  const boxes = (crossChips.length > 1 ? 1 : 0) + (subChips.length > 0 ? 1 : 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
      <SectionHero
        code={code}
        title={name}
        meta={t("section.count").replace("{n}", String(shelf.length))}
        icon={category?.icon}
        art={art}
        accent={isType ? "var(--brand)" : "var(--accent-2)"}
      >
        {custom && (
          <Link
            href={`/special?kind=${custom}`}
            className="tap mt-4 inline-flex w-fit items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-bold text-white transition hover:opacity-90"
            style={{ background: CUSTOM_ORDER_COLOR }}
          >
            <Sparkles size={16} />
            {t(TITLE_KEY[custom])}
          </Link>
        )}
      </SectionHero>

      {boxes > 0 && (
        <div className={`stagger mt-5 grid gap-3 ${boxes > 1 ? "lg:grid-cols-2" : ""}`}>
          {crossChips.length > 1 && (
            <CategoryFilterGroup
              tone={isType ? "sky" : "brand"}
              title={t(isType ? "store.groupTheme" : "store.groupType")}
              hint={t(isType ? "store.groupThemeHint" : "store.groupTypeHint")}
              icon={isType ? THEME_ICON : TYPE_ICON}
              allLabel={t("cat.all")}
              chips={crossChips}
              active={cross}
              subsByCat={NO_SUBS}
              activeSubcategories={NONE}
              subLabel={noLabel}
              subMenuLabel=""
              openMenuFor={null}
              onOpenMenu={noop}
              onToggle={toggleCross}
              onClearGroup={clearCross}
              onToggleSub={noop}
              onClearSubsOf={noop}
            />
          )}
          {subChips.length > 0 && (
            <CategoryFilterGroup
              tone={isType ? "brand" : "sky"}
              title={t("store.subcategory")}
              hint={name}
              icon={SUB_ICON}
              allLabel={t("cat.all")}
              chips={subChips}
              active={subs}
              subsByCat={NO_SUBS}
              activeSubcategories={NONE}
              subLabel={noLabel}
              subMenuLabel=""
              openMenuFor={null}
              onOpenMenu={noop}
              onToggle={toggleSub}
              onClearGroup={clearSubs}
              onToggleSub={noop}
              onClearSubsOf={noop}
            />
          )}
        </div>
      )}

      {shelf.length === 0 ? (
        <div className="mt-6 grid place-items-center rounded-2xl border border-dashed border-line bg-surface py-16 text-center">
          <p className="font-bold text-ink">{t("section.empty")}</p>
          <Link href="/store" className="tap cta mt-4 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition">
            {t("section.browseStore")}
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold text-ink-3">
              {list.length} {t("store.results")}
            </p>
            <label className="relative">
              <span className="sr-only">{t("store.sort")}</span>
              <select
                value={sort}
                onChange={(e) => apply({ sort: e.target.value === "popular" ? null : e.target.value })}
                className="tap h-10 cursor-pointer appearance-none rounded-xl border border-line bg-surface ps-4 pe-9 text-[13px] font-semibold text-ink-2 outline-none transition hover:border-brand focus:border-brand"
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {t(s.key)}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-ink-3">▾</span>
            </label>
          </div>

          {list.length === 0 ? (
            <div className="mt-3 grid place-items-center rounded-2xl border border-dashed border-line bg-surface py-16 text-center">
              <p className="font-bold text-ink">{t("store.empty")}</p>
              <button
                type="button"
                onClick={() => apply({ category: null, subcategory: null })}
                className="tap cta mt-4 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition"
              >
                {t("store.clear")}
              </button>
            </div>
          ) : (
            <>
              <div
                // Remounts when the filters or the order change, so the new set
                // arrives; "show more" only adds to it.
                key={`${cross.join()}:${subs.join()}:${sort}`}
                className="stagger mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
              >
                {list.slice(0, shown).map((p, i) => (
                  <ProductCard key={p.id} productId={p.id} priority={i < 2} />
                ))}
              </div>
              {list.length > shown && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setShown((n) => n + BATCH)}
                    className="tap rounded-xl border border-line bg-surface px-6 py-2.5 text-sm font-bold text-ink-2 transition hover:border-brand hover:text-brand"
                  >
                    {t("text.more")} ({list.length - shown})
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
