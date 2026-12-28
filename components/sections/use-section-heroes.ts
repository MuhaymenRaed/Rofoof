"use client";

import { useCallback, useMemo, type ComponentProps } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import type { SectionHero } from "@/components/sections/section-hero";
import { CUSTOM_ORDER_COLOR, splitCategoryGroups, type Product } from "@/lib/products";
import {
  HOME_SECTION,
  SPECIAL_SECTION,
  STORE_SECTION,
  inSection,
  sectionCovers,
  subSection,
} from "@/lib/sections";
import type { DictKey } from "@/lib/i18n";

/** What a page's banner is built from, before the admin's own look goes on it. */
export type HeroFacts = Omit<ComponentProps<typeof SectionHero>, "code" | "sectionStyle" | "look" | "onEdit">;

export const specialHero = (t: (key: DictKey) => string): HeroFacts => ({
  title: t("special.page.title"),
  tagline: t("special.page.tagline"),
  sheetArt: true,
  accent: CUSTOM_ORDER_COLOR,
});

/**
 * The shop's products best sellers first, a cover for each section, and what
 * the banner of any page is built from — for the pages themselves and for the
 * dashboard's previews of them, so the two can't differ.
 *
 * `popularity` is product ids by units ordered, most first.
 */
export function useSectionHeroes(popularity: string[]) {
  const { t, lang, products, categories, subcategories, sectionStyles } = useCatalog();

  const ranked = useMemo(() => {
    const rank = new Map(popularity.map((id, i) => [id, i]));
    const at = (id: string) => rank.get(id) ?? Number.MAX_SAFE_INTEGER;
    return [...products].sort((a, b) => at(a.id) - at(b.id) || b.order - a.order);
  }, [products, popularity]);
  const covers = useMemo(() => sectionCovers(categories, ranked), [categories, ranked]);

  const heroOf = useCallback(
    (code: string): HeroFacts | null => {
      const name = (x: { nameAr: string; nameEn: string }) => (lang === "ar" ? x.nameAr : x.nameEn || x.nameAr);
      const count = (n: number) => t("section.count").replace("{n}", String(n));
      const shelfOf = (shelf: Product[]) => ({
        meta: count(shelf.length),
        art: shelf.flatMap((p) => (p.image ? [p.image] : [])).slice(0, 3),
      });
      if (code === HOME_SECTION) return null;
      if (code === SPECIAL_SECTION) return specialHero(t);
      if (code === STORE_SECTION) {
        // Every shelf at once: a cover from each, kinds and subjects in turn.
        const { types, themes } = splitCategoryGroups(categories);
        const cover = new Map(covers.map((c) => [c.code, sectionStyles[c.code]?.coverUrl || c.image]));
        const art = Array.from({ length: Math.max(types.length, themes.length) }, (_, i) => [types[i], themes[i]])
          .flat()
          .flatMap((c) => (c && cover.get(c.code)) || []);
        return {
          title: t("nav.store"),
          tagline: t("store.tagline"),
          meta: count(products.length),
          art: art.slice(0, 5),
          many: true,
          accent: "var(--brand)",
        };
      }
      const sub = subcategories.find((s) => subSection(s.code) === code);
      const category = categories.find((c) => c.code === (sub?.categoryCode ?? code));
      return {
        title: sub ? name(sub) : category ? name(category) : t("nav.store"),
        ...shelfOf(ranked.filter((p) => (sub ? p.subcategories.includes(sub.code) : inSection(p, code)))),
        icon: category?.icon,
        accent: category?.group === "type" ? "var(--brand)" : "var(--accent-2)",
      };
    },
    [t, lang, products, categories, subcategories, sectionStyles, ranked, covers],
  );

  return { ranked, covers, heroOf };
}
