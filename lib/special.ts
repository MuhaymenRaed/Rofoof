import type { DictKey } from "./i18n";
import type { ClassicCustomType, CustomPricing } from "./products";

/**
 * Special orders — the shop's custom products (docs/special-orders.sql).
 *
 * Each one is a card the admin made: a kind, sample photos, a description and a
 * price. The customer opens it, adds their own designs on those terms, and the
 * whole request goes to checkout with everything else in the basket.
 *
 * Every rule here is mirrored in place_order(), which prices and validates the
 * request again from special_products. Nothing the browser computes is trusted;
 * it only has to agree, so the customer is never shown a number they won't be
 * charged.
 */

export const SPECIAL_KINDS = ["sticker", "brooch", "medal", "poster"] as const;
export type SpecialKind = (typeof SPECIAL_KINDS)[number];

/** Sticker sheets and medals both come in two sizes, large and small. */
export type PieceSize = "large" | "small";

export interface SpecialProduct {
  id: string;
  kind: SpecialKind;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  /** the admin's sample photos; the first is the card's cover */
  samples: string[];
  /** theme categories, for the filters */
  categoryCodes: string[];
  /** per piece — or, for stickers, per LARGE sheet */
  price: number;
  /** per SMALL sheet (stickers); null = same as the large one */
  priceSmall: number | null;
  /** added per piece / per sheet; null = waterproof isn't offered */
  waterproofExtra: number | null;
  active: boolean;
  order: number;
  createdAt: string;
  /**
   * One of the classic custom requests, shown while the shop has no special
   * product of its own (before the migration, or before the admin makes one).
   * It is ordered the old way, per image, through place_order's original path,
   * so customers can always order a custom design.
   */
  legacy?: boolean;
}

/** What each sheet size holds and needs, and how its preview is laid out. */
export const SHEET: Record<
  PieceSize,
  { capacity: number; min: number; cols: number; rows: number; labelKey: DictKey }
> = {
  large: { capacity: 30, min: 15, cols: 5, rows: 6, labelKey: "special.sheet.large" },
  small: { capacity: 15, min: 5, cols: 3, rows: 5, labelKey: "special.sheet.small" },
};

export const MEDAL_SIZE_KEY: Record<PieceSize, DictKey> = {
  large: "special.medal.large",
  small: "special.medal.small",
};

export const KIND_KEY: Record<SpecialKind, DictKey> = {
  sticker: "special.kind.sticker",
  brooch: "special.kind.brooch",
  medal: "special.kind.medal",
  poster: "special.kind.poster",
};

/** The window's title, by kind: "Order your custom stickers", … */
export const TITLE_KEY: Record<SpecialKind, DictKey> = {
  sticker: "special.title.sticker",
  brooch: "special.title.brooch",
  medal: "special.title.medal",
  poster: "special.title.poster",
};

/** Most sheets one request can hold, and most designs/copies of anything. */
export const MAX_SHEETS = 10;
export const MAX_DESIGNS = 60;
export const MAX_COPIES = 30;
/** The classic sticker request's minimum, still enforced on the old path. */
export const LEGACY_MIN_STICKERS = 10;

/** One uploaded design and how many of it, with a size for medals. */
export interface SpecialDesign {
  url: string;
  copies: number;
  size?: PieceSize;
}

export interface SpecialSheet {
  size: PieceSize;
  designs: SpecialDesign[];
}

/** One special request in the basket. */
export interface SpecialCartLine {
  /** client-generated, only to key and remove the line */
  id: string;
  specialId: string;
  kind: SpecialKind;
  nameAr: string;
  nameEn: string;
  /** a picture of what's being made: the first design */
  cover: string;
  waterproof: boolean;
  note: string;
  /** stickers: one entry per sheet */
  sheets?: SpecialSheet[];
  /** brooches, medals, posters */
  designs?: SpecialDesign[];
  /**
   * The whole request's price, named by an admin instead of worked out. Only
   * the admin-only control in the order window sets it, and place_order()
   * checks is_admin() again before honouring it.
   */
  manualTotal?: number | null;
}

export const sumCopies = (designs: { copies: number }[]) =>
  designs.reduce((n, d) => n + d.copies, 0);

/** Null when the sheet can be printed, or how far off it is. */
export function sheetIssue(size: PieceSize, count: number): "under" | "over" | null {
  if (count < SHEET[size].min) return "under";
  if (count > SHEET[size].capacity) return "over";
  return null;
}

/**
 * Fill a sheet: share its capacity evenly between the designs, the first ones
 * taking the remainder. "Five designs on a large sheet" becomes six of each —
 * the thing most customers want, in one tap.
 */
export function fillSheet<T extends { copies: number }>(designs: T[], size: PieceSize): T[] {
  const n = designs.length;
  if (n === 0) return designs;
  const { capacity } = SHEET[size];
  const each = Math.floor(capacity / n);
  let extra = capacity - each * n;
  return designs.map((d) => {
    const copies = Math.max(1, Math.min(MAX_COPIES, each + (extra-- > 0 ? 1 : 0)));
    return { ...d, copies };
  });
}

/** Price of one sheet; the count on it never changes it. */
export function sheetPrice(
  p: Pick<SpecialProduct, "price" | "priceSmall" | "waterproofExtra">,
  size: PieceSize,
  waterproof: boolean,
): number {
  const base = size === "large" ? p.price : (p.priceSmall ?? p.price);
  return base + (waterproof ? (p.waterproofExtra ?? 0) : 0);
}

/** Price of one brooch, medal or poster. */
export function piecePrice(
  p: Pick<SpecialProduct, "price" | "waterproofExtra">,
  waterproof: boolean,
): number {
  return p.price + (waterproof ? (p.waterproofExtra ?? 0) : 0);
}

/** The cheapest thing on the card: "from 3,000" for stickers. */
export function lowestSpecialPrice(p: SpecialProduct): number {
  return p.kind === "sticker" && !p.legacy ? Math.min(p.price, p.priceSmall ?? p.price) : p.price;
}

export function specialLineTotal(
  line: SpecialCartLine,
  p: Pick<SpecialProduct, "price" | "priceSmall" | "waterproofExtra"> | undefined,
): number {
  if (line.manualTotal != null) return line.manualTotal;
  if (!p) return 0;
  if (line.kind === "sticker") {
    return (line.sheets ?? []).reduce((s, sh) => s + sheetPrice(p, sh.size, line.waterproof), 0);
  }
  return piecePrice(p, line.waterproof) * sumCopies(line.designs ?? []);
}

/** What the basket badge counts: sheets for stickers, pieces for the rest. */
export function specialLineUnits(line: SpecialCartLine): number {
  return line.kind === "sticker" ? (line.sheets?.length ?? 0) : sumCopies(line.designs ?? []);
}

/* --------------------------------- Orders --------------------------------- */

/** order_items.custom_spec, as the app reads it back. */
export interface OrderItemSpec {
  kind: SpecialKind;
  size?: PieceSize;
  /** stickers on the sheet, or pieces on the line */
  count: number;
  /** which sheet of the request this is */
  sheet?: number;
  designs: SpecialDesign[];
}

const isSize = (v: unknown): v is PieceSize => v === "large" || v === "small";

/** Read a spec defensively: a malformed one is no spec, never a crash. */
export function parseSpec(raw: unknown): OrderItemSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!SPECIAL_KINDS.includes(r.kind as SpecialKind)) return null;
  const designs = (Array.isArray(r.designs) ? r.designs : [])
    .map((d): SpecialDesign | null => {
      const o = d as Record<string, unknown>;
      if (!o || typeof o.url !== "string") return null;
      return {
        url: o.url,
        copies: typeof o.copies === "number" && o.copies > 0 ? o.copies : 1,
        ...(isSize(o.size) ? { size: o.size } : {}),
      };
    })
    .filter((d): d is SpecialDesign => d !== null);
  return {
    kind: r.kind as SpecialKind,
    ...(isSize(r.size) ? { size: r.size } : {}),
    count: typeof r.count === "number" ? r.count : sumCopies(designs),
    ...(typeof r.sheet === "number" ? { sheet: r.sheet } : {}),
    designs,
  };
}

/**
 * A line's spec in words: "24 ستكر · 5 تصميم", "3 كبيرة · 2 صغيرة",
 * "5 قطعة · 3 تصميم". Shared by the order card, the board, WhatsApp and the
 * shop's alert so everyone reads the same order. A sheet's size isn't repeated
 * here: place_order() already wrote it into the line's name.
 */
export function specSummary(spec: OrderItemSpec, t: (key: DictKey) => string): string {
  const parts: string[] = [];
  if (spec.kind === "medal") {
    for (const s of ["large", "small"] as const) {
      const n = sumCopies(spec.designs.filter((d) => d.size === s));
      if (n > 0) parts.push(`${n} ${t(MEDAL_SIZE_KEY[s])}`);
    }
  }
  if (parts.length === 0) {
    parts.push(
      `${spec.count} ${t(spec.kind === "sticker" ? "special.unit.stickers" : "special.unit.pieces")}`,
    );
  }
  if (spec.designs.length > 1) parts.push(`${spec.designs.length} ${t("custom.designsCount")}`);
  return parts.join(" · ");
}

/** "×6", or "كبيرة ×3" for a medal: how many of one design to make. */
export function designMark(design: SpecialDesign, t: (key: DictKey) => string): string {
  const size = design.size ? `${t(MEDAL_SIZE_KEY[design.size])} ` : "";
  return `${size}×${design.copies}`;
}

/** A basket line in words: "2 ورقة كبيرة · 1 ورقة صغيرة · 54 ستكر". */
export function specialLineSummary(line: SpecialCartLine, t: (key: DictKey) => string): string {
  if (line.kind !== "sticker") {
    const designs = line.designs ?? [];
    return specSummary({ kind: line.kind, count: sumCopies(designs), designs }, t);
  }
  const sheets = line.sheets ?? [];
  const parts = (["large", "small"] as const)
    .map((s) => ({ s, n: sheets.filter((x) => x.size === s).length }))
    .filter((x) => x.n > 0)
    .map((x) => (sheets.length === 1 ? t(SHEET[x.s].labelKey) : `${x.n} ${t(SHEET[x.s].labelKey)}`));
  const stickers = sheets.reduce((n, s) => n + sumCopies(s.designs), 0);
  return [...parts, `${stickers} ${t("special.unit.stickers")}`].join(" · ");
}

/* ------------------------------ Classic fallback -------------------------- */

const LEGACY_NAMES: Record<ClassicCustomType, { ar: string; en: string }> = {
  sticker: { ar: "ستكرات بتصميمك", en: "Your own stickers" },
  brooch: { ar: "بروشات بتصميمك", en: "Your own brooches" },
  poster: { ar: "بوسترات بتصميمك", en: "Your own posters" },
};

/**
 * The three classic custom requests, as cards. What /special offers until the
 * admin has a product of their own — priced from custom_pricing exactly as the
 * old pop-up was.
 */
export function legacySpecialProducts(pricing: CustomPricing[]): SpecialProduct[] {
  return pricing
    // A row this version doesn't know is not something it can offer.
    .filter((p) => p.kind in LEGACY_NAMES)
    .map((p, i) => ({
      id: `legacy-${p.kind}`,
      kind: p.kind,
      nameAr: LEGACY_NAMES[p.kind].ar,
      nameEn: LEGACY_NAMES[p.kind].en,
      descriptionAr: "",
      descriptionEn: "",
      samples: [],
      categoryCodes: [],
      price: p.unitPrice,
      priceSmall: null,
      waterproofExtra: p.kind === "brooch" ? null : p.waterproofExtra,
      active: true,
      order: i,
      createdAt: "",
      legacy: true,
    }));
}
