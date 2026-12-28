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

/** Sticker sheets and brooches both come in two sizes, large and small. */
export type PieceSize = "large" | "small";

/** The kinds with a price for each size; a medal or a poster has just one. */
export const hasSizes = (kind: SpecialKind) => kind === "sticker" || kind === "brooch";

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
  /** per piece — for stickers per LARGE sheet, for brooches per LARGE one */
  price: number;
  /** per SMALL sheet or SMALL brooch; null = same as the large one */
  priceSmall: number | null;
  /** added for every sticker on a sheet; 0 = the count never changes the price */
  pricePerSticker: number;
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

/** The part of a product that decides what a request costs. */
export type SpecialPricing = Pick<SpecialProduct, "price" | "priceSmall" | "pricePerSticker" | "waterproofExtra">;

/** What each sheet size holds and needs, and how its preview is laid out. */
export const SHEET: Record<
  PieceSize,
  { capacity: number; min: number; cols: number; rows: number; labelKey: DictKey }
> = {
  large: { capacity: 30, min: 15, cols: 5, rows: 6, labelKey: "special.sheet.large" },
  small: { capacity: 15, min: 5, cols: 3, rows: 5, labelKey: "special.sheet.small" },
};

/** A size in words. Arabic agrees with the thing: ورقة كبيرة، بروش كبير. */
export const sizeKey = (kind: SpecialKind, size: PieceSize): DictKey =>
  kind === "brooch" ? `special.brooch.${size}` : `special.size.${size}`;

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

/** One uploaded design and how many of it, with a size for brooches. */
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

/**
 * Put new designs on a sheet. One that is already full makes room by taking
 * copies from whichever design has the most, so the new picture shows up where
 * it was added. There has to be a place for every design to begin with.
 */
export function addToSheet<T extends { copies: number }>(designs: T[], added: T[], size: PieceSize): T[] {
  const next = [...designs, ...added];
  for (let over = sumCopies(next) - SHEET[size].capacity; over > 0; over--) {
    const most = next.reduce((m, d, i) => (d.copies > next[m].copies ? i : m), 0);
    next[most] = { ...next[most], copies: next[most].copies - 1 };
  }
  return next;
}

/** The large or the small price: a blank small one means "same as large". */
const sizePrice = (p: SpecialPricing, size: PieceSize) =>
  size === "small" ? (p.priceSmall ?? p.price) : p.price;

/** Price of one sheet: the paper, plus the admin's price per sticker if any. */
export function sheetPrice(p: SpecialPricing, size: PieceSize, waterproof: boolean, count: number): number {
  return sizePrice(p, size) + p.pricePerSticker * count + (waterproof ? (p.waterproofExtra ?? 0) : 0);
}

/** Price of one brooch, medal or poster. Only brooches come in two sizes. */
export function piecePrice(p: SpecialPricing, waterproof: boolean, size: PieceSize = "large"): number {
  return sizePrice(p, size) + (waterproof ? (p.waterproofExtra ?? 0) : 0);
}

/** The cheapest thing on the card, and whether anything on it costs more. */
export function priceRange(p: SpecialProduct): { from: number; ranged: boolean } {
  if (p.legacy || !hasSizes(p.kind)) return { from: p.price, ranged: false };
  const each =
    p.kind === "sticker"
      ? (["large", "small"] as const).map((s) => sheetPrice(p, s, false, SHEET[s].min))
      : [p.price, p.priceSmall ?? p.price];
  return { from: Math.min(...each), ranged: each[0] !== each[1] || (p.kind === "sticker" && p.pricePerSticker > 0) };
}
export const lowestSpecialPrice = (p: SpecialProduct) => priceRange(p).from;

export function specialLineTotal(line: SpecialCartLine, p: SpecialPricing | undefined): number {
  if (line.manualTotal != null) return line.manualTotal;
  if (!p) return 0;
  if (line.kind === "sticker") {
    return (line.sheets ?? []).reduce(
      (s, sh) => s + sheetPrice(p, sh.size, line.waterproof, sumCopies(sh.designs)),
      0,
    );
  }
  return soldDesigns(line).reduce((s, d) => s + piecePrice(p, line.waterproof, d.size) * d.copies, 0);
}

/**
 * A basket line's designs at the size each is sold in. A basket can be older
 * than the sizes: a brooch from then is a large one, a medal has no size now.
 */
const soldDesigns = (line: SpecialCartLine): SpecialDesign[] =>
  (line.designs ?? []).map(({ url, copies, size }) => ({
    url,
    copies,
    ...(line.kind === "brooch" ? { size: size ?? "large" } : {}),
  }));

/**
 * The same designs as checkout takes them. A place_order() from before brooches
 * had sizes refuses a medal without one, and "large" is its single price there;
 * the one in docs/00-RUN-THIS.sql ignores it.
 */
export const checkoutDesigns = (line: SpecialCartLine): SpecialDesign[] =>
  soldDesigns(line).map((d) => (line.kind === "medal" ? { ...d, size: "large" } : d));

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
  /** which special request of the order this line belongs to, from 1 */
  request?: number;
  specialId?: string;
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
    ...(typeof r.request === "number" ? { request: r.request } : {}),
    ...(typeof r.special_id === "string" ? { specialId: r.special_id } : {}),
    designs,
  };
}

/** One special request of a placed order: every line it became, together. */
export interface SpecialRequest<T> {
  key: string;
  kind: SpecialKind;
  /** the product's own name, without the "large sheet 2" its lines add */
  nameAr: string;
  nameEn: string;
  lines: { item: T; spec: OrderItemSpec }[];
  total: number;
  waterproof: boolean;
  note?: string;
}

/** place_order() names a line "product — large sheet 2"; this is the product. */
const requestName = (name: string, spec: OrderItemSpec) => {
  const at = name.lastIndexOf(" — ");
  return at > 0 && (spec.sheet !== undefined || spec.size !== undefined) ? name.slice(0, at) : name;
};

/**
 * An order's lines, with each special request gathered back into one thing.
 *
 * A request for three sheets is stored as three lines, so each can be printed
 * and downloaded by itself; to a person it is one job. Lines carry the number of
 * their request. In orders placed before they did, sheets follow each other, so
 * a new request began wherever the sheet count starts again.
 */
export function splitSpecialItems<
  T extends { spec?: OrderItemSpec; nameAr: string; nameEn: string; lineTotal: number; waterproof: boolean; note?: string },
>(items: T[]): { requests: SpecialRequest<T>[]; rest: T[] } {
  const requests: SpecialRequest<T>[] = [];
  const rest: T[] = [];
  for (const item of items) {
    const { spec } = item;
    if (!spec) {
      rest.push(item);
      continue;
    }
    const open = requests.find(({ lines }) => {
      const last = lines[lines.length - 1].spec;
      if (spec.request !== undefined) return last.request === spec.request;
      return (
        last.request === undefined &&
        last.specialId === spec.specialId &&
        last.sheet !== undefined &&
        spec.sheet === last.sheet + 1
      );
    });
    if (open) {
      open.lines.push({ item, spec });
      open.total += item.lineTotal;
      open.note ??= item.note;
    } else {
      requests.push({
        key: `${requests.length}`,
        kind: spec.kind,
        nameAr: requestName(item.nameAr, spec),
        nameEn: requestName(item.nameEn, spec),
        lines: [{ item, spec }],
        total: item.lineTotal,
        waterproof: item.waterproof,
        note: item.note,
      });
    }
  }
  return { requests, rest };
}

/** A whole request in words: "2 ورقة كبيرة · 1 ورقة صغيرة · 54 ستكر". */
export function requestSummary(request: SpecialRequest<unknown>, t: (key: DictKey) => string): string {
  const specs = request.lines.map((l) => l.spec);
  if (request.kind === "sticker") {
    return sheetsSummary(specs.map((s) => ({ size: s.size ?? "large", count: s.count })), t);
  }
  const designs = specs.flatMap((s) => s.designs);
  return piecesSummary({ kind: request.kind, count: specs.reduce((n, s) => n + s.count, 0), designs }, t);
}

function sheetsSummary(sheets: { size: PieceSize; count: number }[], t: (key: DictKey) => string): string {
  const parts = (["large", "small"] as const)
    .map((s) => ({ s, n: sheets.filter((x) => x.size === s).length }))
    .filter((x) => x.n > 0)
    .map((x) => (sheets.length === 1 ? t(SHEET[x.s].labelKey) : `${x.n} ${t(SHEET[x.s].labelKey)}`));
  const stickers = sheets.reduce((n, s) => n + s.count, 0);
  return [...parts, `${stickers} ${t("special.unit.stickers")}`].join(" · ");
}

/**
 * Brooches, medals and posters in words: "كبير ×3 · صغير ×2 · 4 تصميم", or
 * "5 قطعة" where nothing has a size. Shared by the order card, the board,
 * WhatsApp and the shop's alert so everyone reads the same order. It goes by
 * the sizes on the designs, not by the kind: medals had them until 2026-12-27,
 * and those orders still have to say which was bought.
 */
function piecesSummary(
  { kind, count, designs }: Pick<OrderItemSpec, "kind" | "count" | "designs">,
  t: (key: DictKey) => string,
): string {
  const sized = (["large", "small"] as const)
    .map((s) => ({ s, n: sumCopies(designs.filter((d) => d.size === s)) }))
    .filter((x) => x.n > 0);
  const rest = count - sized.reduce((n, x) => n + x.n, 0);
  return [
    ...sized.map((x) => `${t(sizeKey(kind, x.s))} ×${x.n}`),
    ...(rest > 0 ? [`${rest} ${t("special.unit.pieces")}`] : []),
    ...(designs.length > 1 ? [`${designs.length} ${t("custom.designsCount")}`] : []),
  ].join(" · ");
}

/** One line of a request: "ورقة 2 · صغيرة · 15/15 ستكر", or "كبير ×3". */
export function requestLineLabel(spec: OrderItemSpec, t: (key: DictKey) => string): string {
  if (spec.kind !== "sticker") return piecesSummary(spec, t);
  const size = spec.size ?? "large";
  return [
    `${t("special.sheet")} ${spec.sheet ?? 1}`,
    t(sizeKey("sticker", size)),
    `${spec.count}/${SHEET[size].capacity} ${t("special.unit.stickers")}`,
  ].join(" · ");
}

/** "×6", or "كبير ×3" for a brooch: how many of one design to make. */
export function designMark(kind: SpecialKind, design: SpecialDesign, t: (key: DictKey) => string): string {
  const size = design.size ? `${t(sizeKey(kind, design.size))} ` : "";
  return `${size}×${design.copies}`;
}

/** A basket line in words: "2 ورقة كبيرة · 1 ورقة صغيرة · 54 ستكر". */
export function specialLineSummary(line: SpecialCartLine, t: (key: DictKey) => string): string {
  if (line.kind !== "sticker") {
    const designs = soldDesigns(line);
    return piecesSummary({ kind: line.kind, count: sumCopies(designs), designs }, t);
  }
  return sheetsSummary((line.sheets ?? []).map((s) => ({ size: s.size, count: sumCopies(s.designs) })), t);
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
      pricePerSticker: 0,
      waterproofExtra: p.kind === "brooch" ? null : p.waterproofExtra,
      active: true,
      order: i,
      createdAt: "",
      legacy: true,
    }));
}
