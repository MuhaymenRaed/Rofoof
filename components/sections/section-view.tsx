"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { useCatalog } from "@/components/providers/store-provider";
import { KindMark } from "@/components/special/kind-mark";
import { ChipRow } from "@/components/ui/chip-row";
import { ProductCard } from "@/components/ui/product-card";
import { SectionHero } from "@/components/sections/section-hero";
import { SectionShelf } from "@/components/sections/section-shelf";
import { ChevronEnd } from "@/components/icons";
import { CUSTOM_ORDER_COLOR, lowestPrice, splitCategoryGroups } from "@/lib/products";
import { SECTION_PIECE, emptySectionStyle, inSection, sectionCovers, type SectionStyle } from "@/lib/sections";
import { TITLE_KEY } from "@/lib/special";
import { parseListParam, toggleInList, withParams, type ParamValue } from "@/lib/url-params";
import type { DictKey } from "@/lib/i18n";

type CSSVars = React.CSSProperties & Record<string, string>;

// Admins only, and only once they press the pencil.
const SectionEditorModal = dynamic(
  () => import("@/components/dashboard/section-editor-modal").then((m) => m.SectionEditorModal),
  { ssr: false },
);

type Sort = "popular" | "newest" | "priceAsc" | "priceDesc";
const SORTS: { id: Sort; key: DictKey }[] = [
  { id: "popular", key: "sort.popular" },
  { id: "newest", key: "sort.newest" },
  { id: "priceAsc", key: "sort.priceAsc" },
  { id: "priceDesc", key: "sort.priceDesc" },
];

/** Full rows at every column count the grid uses: two, three and four. */
const BATCH = 24;

/**
 * One section's own page (/section/<code>): its banner, its falling shapes and
 * its music, all the admin's to set, and everything it sells.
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
  const { t, lang, products, categories, subcategories, sectionStyles, specialProducts } = useCatalog();
  const { isAdmin, ready } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [shown, setShown] = useState(BATCH);
  const [editing, setEditing] = useState(false);
  /** what the admin just saved, until the page arrives with it */
  const [saved, setSaved] = useState<SectionStyle>();

  const category = categories.find((c) => c.code === code);
  const isType = category?.group === "type";
  const name = category ? (lang === "ar" ? category.nameAr : category.nameEn || category.nameAr) : t("nav.store");
  const accent = isType ? "var(--brand)" : "var(--accent-2)";

  /** Everything, best sellers first; then this section's part of it. */
  const ranked = useMemo(() => {
    const rank = new Map(popularity.map((id, i) => [id, i]));
    const at = (id: string) => rank.get(id) ?? Number.MAX_SAFE_INTEGER;
    return [...products].sort((a, b) => at(a.id) - at(b.id) || b.order - a.order);
  }, [products, popularity]);
  const shelf = useMemo(() => ranked.filter((p) => inSection(p, code)), [ranked, code]);
  const art = useMemo(() => shelf.flatMap((p) => (p.image ? [p.image] : [])).slice(0, 3), [shelf]);
  const covers = useMemo(() => sectionCovers(categories, ranked), [categories, ranked]);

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

  // Only the filters that would find something here.
  const crossChips = useMemo(() => {
    const { types, themes } = splitCategoryGroups(categories);
    return (isType ? themes : types).flatMap((c) => {
      const count = shelf.filter((p) => inSection(p, c.code)).length;
      return count > 0 ? [{ code: c.code, label: lang === "ar" ? c.nameAr : c.nameEn || c.nameAr, count }] : [];
    });
  }, [categories, isType, shelf, lang]);
  const subChips = useMemo(
    () =>
      subcategories.flatMap((s) => {
        if (s.categoryCode !== code) return [];
        const count = shelf.filter((p) => p.subcategories.includes(s.code)).length;
        return count > 0 ? [{ code: s.code, label: lang === "ar" ? s.nameAr : s.nameEn || s.nameAr, count }] : [];
      }),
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

  const hero = {
    title: name,
    meta: t("section.count").replace("{n}", String(shelf.length)),
    icon: category?.icon,
    art,
    accent,
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6" style={{ "--c": accent } as CSSVars}>
      <SectionHero
        {...hero}
        code={code}
        sectionStyle={saved}
        onEdit={ready && isAdmin ? () => setEditing(true) : undefined}
      />

      {custom && (
        <Link
          href={`/special?kind=${custom}`}
          style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
          className="tap tap-soft group mt-3 flex items-center gap-3.5 rounded-2xl border border-[color-mix(in_srgb,var(--c)_30%,var(--line-2))] bg-[color-mix(in_srgb,var(--c)_6%,var(--surface))] p-3 pe-4 transition hover:border-[var(--c)]"
        >
          <KindMark kind={custom} />
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-extrabold text-ink sm:text-sm">{t(TITLE_KEY[custom])}</span>
            <span className="mt-0.5 block text-[11px] font-medium text-ink-3 sm:text-xs">{t("section.ownHint")}</span>
          </span>
          <ChevronEnd size={18} className="shrink-0 text-[var(--c)] transition-transform group-hover:-translate-x-1 ltr:rotate-180 ltr:group-hover:translate-x-1" />
        </Link>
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
          <div className="mt-6 space-y-2">
            {crossChips.length > 1 && (
              <ChipRow
                allLabel={t("cat.all")}
                chips={crossChips}
                active={cross}
                onToggle={(c) => apply({ category: toggleInList(cross, c) })}
                onClear={() => apply({ category: null })}
              />
            )}
            {subChips.length > 1 && (
              <ChipRow
                label={t("store.subcategory")}
                allLabel={t("cat.all")}
                chips={subChips}
                active={subs}
                onToggle={(c) => apply({ subcategory: toggleInList(subs, c) })}
                onClear={() => apply({ subcategory: null })}
              />
            )}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold tabular-nums text-ink-3">
              {list.length} {t("store.results")}
            </p>
            <label className="relative">
              <span className="sr-only">{t("store.sort")}</span>
              <select
                value={sort}
                onChange={(e) => apply({ sort: e.target.value === "popular" ? null : e.target.value })}
                className="tap h-10 cursor-pointer appearance-none rounded-full border border-line bg-surface ps-4 pe-9 text-[13px] font-semibold text-ink-2 outline-none transition hover:border-[var(--c)] focus:border-[var(--c)]"
              >
                {SORTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {t(s.key)}
                  </option>
                ))}
              </select>
              <span className="pointer-events-none absolute inset-y-0 end-3.5 grid place-items-center text-ink-3">▾</span>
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
                    className="tap rounded-full border border-line bg-surface px-7 py-2.5 text-sm font-bold text-ink-2 transition hover:border-[var(--c)] hover:text-[var(--c)]"
                  >
                    {t("text.more")} ({list.length - shown})
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}

      <SectionShelf covers={covers} titleKey="section.more" start={isType ? "type" : "theme"} exclude={code} />

      {editing && (
        <SectionEditorModal
          name={name}
          saved={saved ?? sectionStyles[code] ?? emptySectionStyle(code)}
          hero={hero}
          onClose={() => setEditing(false)}
          onSaved={(style) => {
            setEditing(false);
            setSaved(style);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
