"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { useCatalog } from "@/components/providers/store-provider";
import { KindMark } from "@/components/special/kind-mark";
import { ChipRow, QuickPicks } from "@/components/ui/chip-row";
import { ProductCard } from "@/components/ui/product-card";
import { SectionHero } from "@/components/sections/section-hero";
import { SectionShelf } from "@/components/sections/section-shelf";
import { useSectionHeroes } from "@/components/sections/use-section-heroes";
import { ChevronEnd } from "@/components/icons";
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
import { offerSections, openAtOnce, useOpenSections } from "@/lib/hooks/use-page-style";
import { CUSTOM_ORDER_COLOR, lowestPrice, splitCategoryGroups } from "@/lib/products";
import { SECTION_PIECE, emptySectionStyle, inSection, layeredStyle, subSection, type SectionStyle } from "@/lib/sections";
import { TITLE_KEY } from "@/lib/special";
import { parseListParam, showQuery, toggleInList, withParams } from "@/lib/url-params";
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
 * plus the section's own parts. All of it lives in the URL, so a link carries the
 * exact view. With one part open the page is that part's: its name, its picture,
 * its shapes and its music, over the section's.
 */
export function SectionView({
  code,
  popularity,
}: {
  code: string;
  /** product ids by units ordered, most first */
  popularity: string[];
}) {
  const { t, lang, categories, subcategories, sectionStyles, specialProducts } = useCatalog();
  const { isAdmin, ready } = useAuth();
  const params = useSearchParams();
  const [shown, setShown] = useState(BATCH);
  const [editing, setEditing] = useState(false);
  /** looks the admin just saved, until the page arrives with them */
  const [saved, setSaved] = useState<Record<string, SectionStyle>>({});

  const isType = categories.find((c) => c.code === code)?.group === "type";
  /** Everything, best sellers first; then this section's part of it. */
  const { ranked, covers, heroOf } = useSectionHeroes(popularity);
  const shelf = useMemo(() => ranked.filter((p) => inSection(p, code)), [ranked, code]);

  /* -------------------------------- filters --------------------------------- */

  const parentOf = useMemo(() => new Map(subcategories.map((s) => [s.code, s.categoryCode])), [subcategories]);
  const isOwn = useCallback((c: string) => c === code, [code]);
  const isCross = useCallback((c: string) => c !== code, [code]);
  const picked = useMemo<Picked>(
    () => ({
      category: parseListParam(params.get("category")).filter(isCross),
      subcategory: parseListParam(params.get("subcategory")).filter((s) => parentOf.has(s)),
    }),
    [params, isCross, parentOf],
  );
  const own = useMemo(() => pickedIn(picked, isOwn, parentOf), [picked, isOwn, parentOf]);
  const cross = useMemo(() => pickedIn(picked, isCross, parentOf), [picked, isCross, parentOf]);
  const sort = (SORTS.some((s) => s.id === params.get("sort")) ? params.get("sort") : "popular") as Sort;

  const apply = (patch: Partial<Picked> & { sort?: Sort }) => {
    const q = withParams(new URLSearchParams(params.toString()), {
      ...patch,
      ...(patch.sort ? { sort: patch.sort === "popular" ? null : patch.sort } : {}),
    });
    setShown(BATCH);
    showQuery(q);
  };

  // Only the filters that would find something here, each row counting what the
  // other leaves.
  const { crossChips, ownChips, found } = useMemo(() => {
    const { types, themes } = splitCategoryGroups(categories);
    const [inOwn, inCross] = [rowFilter(own, parentOf), rowFilter(cross, parentOf)];
    const mine = categories.filter((c) => c.code === code);
    return {
      crossChips: chipsFor(isType ? themes : types, subcategories, shelf.filter(inOwn), cross, lang),
      ownChips: chipsFor(mine, subcategories, shelf.filter(inCross), own, lang).flatMap((c) => c.parts ?? []),
      found: shelf.filter((p) => inOwn(p) && inCross(p)),
    };
  }, [categories, subcategories, isType, code, shelf, own, cross, parentOf, lang]);

  const list = useMemo(() => {
    if (sort === "newest") return [...found].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (sort === "priceAsc") return [...found].sort((a, b) => lowestPrice(a) - lowestPrice(b));
    if (sort === "priceDesc") return [...found].sort((a, b) => lowestPrice(b) - lowestPrice(a));
    return found;
  }, [found, sort]);

  /* -------------------------------- the look -------------------------------- */

  // The section itself is always open; a subject picked in it, or one of its own
  // parts, goes on top.
  const layersOf = useCallback(
    (p: Picked) => {
      const itself = { category: [code], subcategory: pickedIn(p, isOwn, parentOf).subcategory };
      const others = pickedIn(p, isCross, parentOf);
      const [themes, types] = isType ? [others, itself] : [itself, others];
      return openSections(themes, types, parentOf).filter((c) => c !== code);
    },
    [code, isType, isOwn, isCross, parentOf],
  );
  const layers = useMemo(() => layersOf(picked), [layersOf, picked]);
  useOpenSections(layers, params.toString());
  // Its parts are in view from the start.
  const parts = ownChips.map((c) => subSection(c.code)).join();
  useEffect(() => offerSections(parts ? parts.split(",") : []), [parts]);
  /** the one part of this section that is open: the banner is then its own */
  const part = own.subcategory.length === 1 ? subSection(own.subcategory[0]) : null;
  const shownSection = part ?? code;
  const hero = useMemo(() => heroOf(shownSection)!, [heroOf, shownSection]);
  const styles = { ...sectionStyles, ...saved };
  const styleOf = (c: string) => styles[c] ?? emptySectionStyle(c);

  // "Order your own stickers" belongs beside the stickers, when it's on offer.
  const kind = SECTION_PIECE[code];
  const custom = kind && specialProducts.some((p) => p.kind === kind) ? kind : null;

  return (
    <div
      className="mx-auto max-w-6xl px-4 py-6 sm:px-6"
      style={{ "--c": hero.accent, "--c-ink": isType ? "#fff" : "var(--accent-2-ink)" } as CSSVars}
    >
      <SectionHero
        {...hero}
        code={shownSection}
        sectionStyle={layeredStyle(styles, code, part ? [part] : [])}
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
            <span className="mt-0.5 block text-[11px] font-medium text-ink-3 sm:text-xs">{t(custom === "disc" ? "section.ownHintDisc" : "section.ownHint")}</span>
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
            <QuickPicks
              picked={picked}
              onPick={(next) => {
                openAtOnce(layersOf(next));
                apply(next);
              }}
            >
              {(shown, pick) => {
                const [on, part] = [pickedIn(shown, isCross, parentOf), pickedIn(shown, isOwn, parentOf)];
                return (
                  <>
                    {(crossChips.length > 1 || crossChips.some((c) => c.parts?.length) || cross.category.length > 0) && (
                      <ChipRow
                        allLabel={t("cat.all")}
                        partsLabel={t("store.subcategory")}
                        chips={crossChips}
                        active={[...on.category, ...on.subcategory]}
                        onToggle={(c) => pick(pressChip(shown, c, parentOf))}
                        onClear={() => pick(clearRow(shown, isCross, parentOf))}
                        onPart={(s) => pick(pressPart(shown, s, parentOf))}
                        onWhole={(c) => pick(pressWhole(shown, c, parentOf))}
                        onList={(list) => offerSections(list.map(subSection))}
                      />
                    )}
                    {ownChips.length > 0 && (
                      <ChipRow
                        label={t("store.subcategory")}
                        allLabel={t("cat.all")}
                        chips={ownChips}
                        active={part.subcategory}
                        onToggle={(s) => pick({ ...shown, subcategory: toggleInList(shown.subcategory, s) })}
                        onClear={() => pick(clearRow(shown, isOwn, parentOf))}
                      />
                    )}
                  </>
                );
              }}
            </QuickPicks>
          </div>

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="text-xs font-semibold tabular-nums text-ink-3">
              {list.length} {t("store.results")}
            </p>
            <label className="relative">
              <span className="sr-only">{t("store.sort")}</span>
              <select
                value={sort}
                onChange={(e) => apply({ sort: e.target.value as Sort })}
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
                onClick={() => apply({ category: [], subcategory: [] })}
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
                key={`${picked.category.join()}:${picked.subcategory.join()}:${sort}`}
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
          name={hero.title}
          saved={styleOf(shownSection)}
          under={part ? styleOf(code) : undefined}
          hero={hero}
          onClose={() => setEditing(false)}
          onSaved={(style) => {
            setEditing(false);
            setSaved((prev) => ({ ...prev, [style.code]: style }));
          }}
        />
      )}
    </div>
  );
}
