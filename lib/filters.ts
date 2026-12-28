/**
 * Filtering by category, and by the parts inside one: which products a row of
 * filters lets through, what its chips say, and what pressing one does to the
 * address. Pure functions, shared by the store and the section pages, so the
 * same link means the same thing on both.
 *
 * Inside a row the picks add up (stickers or posters); two rows narrow each
 * other (stickers, about games).
 */

import type { Lang } from "./i18n";
import type { CategoryInfo, Product, SubcategoryInfo } from "./products";
import { inSection, subSection } from "./sections";
import { toggleInList } from "./url-params";

/** What is picked, as the address holds it. A category named beside one of its
 *  parts means that part, not the whole of it. */
export interface Picked {
  category: string[];
  subcategory: string[];
}

/** subcategory code → the category it is a part of */
export type ParentOf = ReadonlyMap<string, string>;

export interface Chip {
  code: string;
  label: string;
  /** how many products it would find */
  count?: number;
  /** what it can be narrowed to, behind the "+" on it */
  parts?: Omit<Chip, "parts">[];
}

/** The categories a row has something picked in, each with its picked parts. */
function pickedCategories({ category, subcategory }: Picked, parentOf: ParentOf) {
  const codes = new Set(category);
  for (const s of subcategory) {
    const parent = parentOf.get(s);
    if (parent) codes.add(parent);
  }
  return [...codes].map((code) => ({ code, parts: subcategory.filter((s) => parentOf.get(s) === code) }));
}

/** What is picked in one row: the categories `inRow` accepts, and their parts. */
export function pickedIn(p: Picked, inRow: (code: string) => boolean, parentOf: ParentOf): Picked {
  return {
    category: p.category.filter(inRow),
    subcategory: p.subcategory.filter((s) => {
      const parent = parentOf.get(s);
      return parent !== undefined && inRow(parent);
    }),
  };
}

/** Whether a product gets past one row. With nothing picked, everything does. */
export function rowFilter(
  picked: Picked,
  parentOf: ParentOf,
): (p: Pick<Product, "category" | "categories" | "subcategories">) => boolean {
  const wanted = pickedCategories(picked, parentOf);
  if (wanted.length === 0) return () => true;
  return (p) =>
    wanted.some(({ code, parts }) =>
      parts.length > 0 ? parts.some((s) => p.subcategories.includes(s)) : inSection(p, code),
    );
}

/** A row's chips: only what would find something in `products`, and what is on. */
export function chipsFor(
  categories: CategoryInfo[],
  subcategories: SubcategoryInfo[],
  products: Product[],
  picked: Picked,
  lang: Lang,
): Chip[] {
  const name = (x: { nameAr: string; nameEn: string }) => (lang === "ar" ? x.nameAr : x.nameEn || x.nameAr);
  return categories.flatMap((c) => {
    const count = products.filter((p) => inSection(p, c.code)).length;
    const parts = subcategories.flatMap((s) => {
      if (s.categoryCode !== c.code) return [];
      const n = products.filter((p) => p.subcategories.includes(s.code)).length;
      return n > 0 || picked.subcategory.includes(s.code) ? [{ code: s.code, label: name(s), count: n }] : [];
    });
    const on = picked.category.includes(c.code) || parts.some((s) => picked.subcategory.includes(s.code));
    return count > 0 || on ? [{ code: c.code, label: name(c), count, parts }] : [];
  });
}

/* --------------------------------- presses -------------------------------- */

/** A chip: one that is on, whole or in part, goes off with all its parts. */
export function pressChip(p: Picked, code: string, parentOf: ParentOf): Picked {
  const parts = p.subcategory.filter((s) => parentOf.get(s) === code);
  return p.category.includes(code) || parts.length > 0
    ? { category: p.category.filter((c) => c !== code), subcategory: p.subcategory.filter((s) => !parts.includes(s)) }
    : { ...p, category: [...p.category, code] };
}

/** One of a chip's parts. The chip goes on with it, and stays on without it. */
export function pressPart(p: Picked, code: string, parentOf: ParentOf): Picked {
  const parent = parentOf.get(code);
  return {
    category: !parent || p.category.includes(parent) ? p.category : [...p.category, parent],
    subcategory: toggleInList(p.subcategory, code),
  };
}

/** "All" in a chip's own list: the whole category, none of its parts. */
export function pressWhole(p: Picked, code: string, parentOf: ParentOf): Picked {
  return {
    category: p.category.includes(code) ? p.category : [...p.category, code],
    subcategory: p.subcategory.filter((s) => parentOf.get(s) !== code),
  };
}

/** A row's "all": that row empty, the other as it was. */
export function clearRow(p: Picked, inRow: (code: string) => boolean, parentOf: ParentOf): Picked {
  const gone = pickedIn(p, inRow, parentOf);
  return {
    category: p.category.filter((c) => !gone.category.includes(c)),
    subcategory: p.subcategory.filter((s) => !gone.subcategory.includes(s)),
  };
}

/**
 * The section that is open when these are the filters, and its part if one is,
 * outermost first: what the page then looks and sounds like. What a thing is
 * about decides before what it is, so anime stickers wear the anime section's
 * look; several at once are nobody's.
 */
export function openSections(themes: Picked, types: Picked, parentOf: ParentOf): string[] {
  for (const row of [themes, types]) {
    const on = pickedCategories(row, parentOf);
    if (on.length === 0) continue;
    if (on.length > 1) return [];
    const [{ code, parts }] = on;
    return parts.length === 1 ? [code, subSection(parts[0])] : [code];
  }
  return [];
}
