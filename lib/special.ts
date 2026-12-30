import type { DictKey } from "./i18n";
import { deviceLabel } from "./disc-devices";
import { isArtworkUrl } from "./media";

/**
 * Special orders — the shop's custom products (docs/special-orders.sql).
 *
 * Each one is a card the admin made: a kind, a picture, the sizes it comes in and
 * a price. The customer opens it, adds their own designs on those terms, and the
 * whole request goes to checkout with everything else in the basket. The shop
 * keeps a handful of general ones, one per kind, rather than one per theme.
 *
 * Every rule here is mirrored in place_order(), which prices and validates the
 * request again from special_products. Nothing the browser computes is trusted;
 * it only has to agree, so the customer is never shown a number they won't be
 * charged.
 */

export const SPECIAL_KINDS = ["sticker", "brooch", "medal", "poster", "disc", "other"] as const;
export type SpecialKind = (typeof SPECIAL_KINDS)[number];

export type PieceSize = "large" | "small";

/**
 * The sizes a product is sold in, as the admin chose them: both, or one. For
 * stickers one size is a sheet, so it says which; anything else sold in one
 * size is "large" and simply has no size to pick. "" is a product nobody has
 * chosen for yet.
 */
export const SIZE_CHOICES = ["", "both", "large", "small"] as const;
export type SizeChoice = (typeof SIZE_CHOICES)[number];

type Sized = Pick<SpecialProduct, "kind" | "sizes">;

/** Large and small, each with a price of its own. place_order() asks the same. */
export const hasTwoSizes = ({ kind, sizes }: Sized) =>
  sizes === "both" || (sizes === "" && (kind === "sticker" || kind === "brooch"));

/** The sheets a sticker product offers: one of them, or both. */
export const sheetSizes = (p: Sized): PieceSize[] =>
  hasTwoSizes(p) ? ["large", "small"] : [p.sizes === "small" ? "small" : "large"];

export interface SpecialProduct {
  id: string;
  kind: SpecialKind;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  /** the card's picture is the first; the order window shows none of them */
  samples: string[];
  /** theme categories from when the page had filters; kept as they are */
  categoryCodes: string[];
  sizes: SizeChoice;
  /** per piece, or per large one / large sheet where there are two sizes */
  price: number;
  /** per small one / small sheet; null = same as the large one */
  priceSmall: number | null;
  /** added for every sticker on a sheet; 0 = the count never changes the price */
  pricePerSticker: number;
  /** added per piece / per sheet; null = waterproof isn't offered */
  waterproofExtra: number | null;
  /** plays while this product's window is open; "" = none */
  musicUrl: string;
  musicTitle: string;
  /** how loud, 5 to 100 */
  musicVolume: number;
  active: boolean;
  order: number;
  createdAt: string;
}

/** The part of a product that decides what a request costs. */
export type SpecialPricing = Pick<
  SpecialProduct,
  "kind" | "sizes" | "price" | "priceSmall" | "pricePerSticker" | "waterproofExtra"
>;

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
  kind === "brooch" || kind === "poster" ? `special.brooch.${size}` : `special.size.${size}`;

export const KIND_KEY: Record<SpecialKind, DictKey> = {
  sticker: "special.kind.sticker",
  brooch: "special.kind.brooch",
  medal: "special.kind.medal",
  poster: "special.kind.poster",
  disc: "special.kind.disc",
  other: "special.kind.other",
};

/** An invitation, by kind: "Order your custom stickers", … */
export const TITLE_KEY: Record<SpecialKind, DictKey> = {
  sticker: "special.title.sticker",
  brooch: "special.title.brooch",
  medal: "special.title.medal",
  poster: "special.title.poster",
  disc: "special.title.disc",
  other: "special.title.other",
};

/** Most sheets one request can hold, and most designs/copies of anything. */
export const MAX_SHEETS = 10;
export const MAX_DESIGNS = 60;
export const MAX_COPIES = 30;

/** How many of one thing, and which size where there are two. */
interface Pieces {
  copies: number;
  size?: PieceSize;
}

/** One uploaded design. */
export interface SpecialDesign extends Pieces {
  url: string;
}

/**
 * A disc medal, ordered by name: the shop makes its artwork. The pictures only
 * show what the customer means, so there may be none.
 */
export interface DiscOrder extends Pieces {
  /** the game or disc, with its part: "God of War 2" */
  title: string;
  /** what it plays on (lib/disc-devices.ts); "" = the customer leaves it to us */
  device: string;
  pictures: string[];
}

/** What a disc order may hold. place_order() refuses more. */
export const DISC_LIMITS = { title: 120, device: 60, pictures: 6 };

/**
 * A file name for every design of a line: `02-x6` is the second one, six of it.
 * ASCII, as names in a ZIP have to be (lib/zip.ts).
 */
export const pictureNames = (designs: SpecialDesign[]): string[] =>
  designs.map((d, i) =>
    [String(i + 1).padStart(2, "0"), ...(d.size ? [d.size] : []), `x${d.copies}`].join("-"),
  );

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
  /** a picture of what's being made: the first design. "" = a disc without one */
  cover: string;
  waterproof: boolean;
  note: string;
  /** stickers: one entry per sheet */
  sheets?: SpecialSheet[];
  /** a disc medal */
  disc?: DiscOrder;
  /** everything else */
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

/** Price of one piece, at the size it is made in if the product has two. */
export function piecePrice(p: SpecialPricing, waterproof: boolean, size: PieceSize = "large"): number {
  return sizePrice(p, hasTwoSizes(p) ? size : "large") + (waterproof ? (p.waterproofExtra ?? 0) : 0);
}

/** The cheapest thing on the card, and whether anything on it costs more. */
export function priceRange(p: SpecialProduct): { from: number; ranged: boolean } {
  const each =
    p.kind === "sticker"
      ? sheetSizes(p).map((s) => sheetPrice(p, s, false, SHEET[s].min))
      : hasTwoSizes(p)
        ? [p.price, p.priceSmall ?? p.price]
        : [p.price];
  return {
    from: Math.min(...each),
    ranged: new Set(each).size > 1 || (p.kind === "sticker" && p.pricePerSticker > 0),
  };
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
  return soldPieces(line, p).reduce((s, d) => s + piecePrice(p, line.waterproof, d.size) * d.copies, 0);
}

/**
 * Pieces at the size each is sold in today. The basket can be older than the
 * admin's choice of sizes: where there are two, a piece without one is large;
 * where there is one, a size left on a piece means nothing.
 */
const sold = <T extends Pieces>(pieces: T[], p: Sized | undefined): T[] =>
  pieces.map((piece) => (p ? { ...piece, size: hasTwoSizes(p) ? (piece.size ?? "large") : undefined } : piece));

export const soldDesigns = (line: SpecialCartLine, p: Sized | undefined) => sold(line.designs ?? [], p);
export const soldDisc = (line: SpecialCartLine, p: Sized | undefined) => sold(line.disc ? [line.disc] : [], p)[0];

const soldPieces = (line: SpecialCartLine, p: Sized | undefined): Pieces[] =>
  line.disc ? [soldDisc(line, p)] : soldDesigns(line, p);

/** What the basket badge counts: sheets for stickers, pieces for the rest. */
export function specialLineUnits(line: SpecialCartLine): number {
  return line.kind === "sticker" ? (line.sheets?.length ?? 0) : sumCopies(soldPieces(line, undefined));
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
  /** a disc medal ordered by name; `designs` is empty then */
  disc?: DiscOrder;
  designs: SpecialDesign[];
}

/** Every picture of a line: a disc's that explain it, or the designs to print. */
export const specPictures = ({ disc, designs }: OrderItemSpec): string[] => disc?.pictures ?? designs.map((d) => d.url);

const isSize = (v: unknown): v is PieceSize => v === "large" || v === "small";
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Which size of a product a catalogue line is: `{"size": "small"}` in the same
 *  column, on products sold in two. */
export const lineSize = (raw: unknown): PieceSize | undefined => {
  const size = (raw as { size?: unknown } | null | undefined)?.size;
  return isSize(size) ? size : undefined;
};

const copiesOf = (o: Record<string, unknown>): Pieces => ({
  copies: typeof o.copies === "number" && o.copies > 0 ? o.copies : 1,
  ...(isSize(o.size) ? { size: o.size } : {}),
});

/** Read a spec defensively: a malformed one is no spec, never a crash. */
export function parseSpec(raw: unknown): OrderItemSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (!SPECIAL_KINDS.includes(r.kind as SpecialKind)) return null;
  const raws = (Array.isArray(r.designs) ? r.designs : []).filter(
    (d): d is Record<string, unknown> => !!d && typeof d === "object",
  );
  const designs = raws.flatMap((o): SpecialDesign[] =>
    typeof o.url === "string" ? [{ url: o.url, ...copiesOf(o) }] : [],
  );
  const named = r.kind === "disc" ? raws.find((o) => text(o.title)) : undefined;
  const disc: DiscOrder | undefined = named && {
    title: text(named.title),
    device: text(named.device),
    // Opened by the admin with one click, so nothing that isn't ours gets in.
    pictures: (Array.isArray(named.pictures) ? named.pictures : []).filter(
      (u): u is string => typeof u === "string" && isArtworkUrl(u),
    ),
    ...copiesOf(named),
  };
  return {
    kind: r.kind as SpecialKind,
    ...(isSize(r.size) ? { size: r.size } : {}),
    count: typeof r.count === "number" ? r.count : sumCopies(disc ? [disc] : designs),
    ...(typeof r.sheet === "number" ? { sheet: r.sheet } : {}),
    ...(typeof r.request === "number" ? { request: r.request } : {}),
    ...(typeof r.special_id === "string" ? { specialId: r.special_id } : {}),
    ...(disc ? { disc } : {}),
    // A named disc's pictures are the checked ones above, and only those.
    designs: disc ? [] : designs,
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

/**
 * A disc by its name and device, for a line of text. The invisible marks keep
 * each a piece of its own, or the count that follows an English name in an
 * Arabic line is drawn on the wrong side of it.
 */
const discName = ({ title, device }: Pick<DiscOrder, "title" | "device">, t: (key: DictKey) => string) =>
  [title, ...(device ? [deviceLabel(device, t)] : [])].map((s) => `\u2068${s}\u2069`).join(" · ");

/** A whole request in words: "2 ورقة كبيرة · 1 ورقة صغيرة · 54 ستكر". A disc
 *  comes with its name in front: without it nobody can tell what to make. */
export function requestSummary(request: SpecialRequest<unknown>, t: (key: DictKey) => string): string {
  const disc = request.lines[0]?.spec.disc;
  return [...(disc ? [discName(disc, t)] : []), requestCount(request, t)].join(" · ");
}

/** The same without the name, for where that is written beside it. */
export function requestCount(request: SpecialRequest<unknown>, t: (key: DictKey) => string): string {
  const specs = request.lines.map((l) => l.spec);
  if (request.kind === "sticker") {
    return sheetsSummary(specs.map((s) => ({ size: s.size ?? "large", count: s.count })), t);
  }
  const pieces = specs.flatMap((s): Pieces[] => (s.disc ? [s.disc] : s.designs));
  return piecesSummary({ kind: request.kind, count: specs.reduce((n, s) => n + s.count, 0), pieces }, t);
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
 * Anything but stickers in words: "كبير ×3 · صغير ×2 · 4 تصميم", or "5 قطعة"
 * where nothing has a size. Shared by the order card, the board, WhatsApp and
 * the shop's alert so everyone reads the same order. It goes by the sizes on
 * the designs: a product's sizes can change after it was bought.
 */
function piecesSummary(
  { kind, count, pieces }: { kind: SpecialKind; count: number; pieces: Pieces[] },
  t: (key: DictKey) => string,
): string {
  const sized = (["large", "small"] as const)
    .map((s) => ({ s, n: sumCopies(pieces.filter((d) => d.size === s)) }))
    .filter((x) => x.n > 0);
  const rest = count - sized.reduce((n, x) => n + x.n, 0);
  return [
    ...sized.map((x) => `${t(sizeKey(kind, x.s))} ×${x.n}`),
    ...(rest > 0 ? [`${rest} ${t("special.unit.pieces")}`] : []),
    ...(pieces.length > 1 ? [`${pieces.length} ${t("custom.designsCount")}`] : []),
  ].join(" · ");
}

/** One line of a request: "ورقة 2 · صغيرة · 15/15 ستكر", or "كبير ×3". */
export function requestLineLabel(spec: OrderItemSpec, t: (key: DictKey) => string): string {
  if (spec.kind !== "sticker") {
    return piecesSummary({ ...spec, pieces: spec.disc ? [spec.disc] : spec.designs }, t);
  }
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
export function specialLineSummary(
  line: SpecialCartLine,
  t: (key: DictKey) => string,
  product: SpecialProduct | undefined,
): string {
  if (line.kind !== "sticker") {
    const pieces = soldPieces(line, product);
    return piecesSummary({ kind: line.kind, count: sumCopies(pieces), pieces }, t);
  }
  return sheetsSummary((line.sheets ?? []).map((s) => ({ size: s.size, count: sumCopies(s.designs) })), t);
}
