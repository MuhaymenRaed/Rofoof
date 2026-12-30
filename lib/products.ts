import type { DictKey } from "./i18n";
import type { HomeNote, SeasonId } from "./seasons";
import type { OrderItemSpec, PieceSize } from "./special";

/** Category codes are dynamic — admins can create new ones in the dashboard. */
export type Category = string;
/** Fandom codes are dynamic too (gaming/anime/… + admin-created). */
export type Fandom = string;
export type Badge = "bestseller" | "new" | "waterproof";

/**
 * Which of the store's two filter groups a category belongs to.
 *
 *  - "type"  — what the thing physically IS: sticker, poster, brooch, medal.
 *  - "theme" — what it is ABOUT: games, anime, football, girly…
 *
 * The distinction is the whole point of the split filter: the two groups are
 * OR-ed inside themselves and AND-ed against each other, so "stickers" +
 * "games" reads as "game stickers" rather than "stickers and games".
 */
export type CategoryGroup = "type" | "theme";

/**
 * How a category is grouped before `categories.category_group` exists.
 *
 * Schema and code land at different times here (see AGENTS.md), and a store
 * whose type chips had all fallen into the theme group would be worse than
 * the one flat row it replaces. These are the five product forms the shop
 * sells; everything else an admin adds is a subject, which is also the right
 * default for a brand-new category.
 */
export const PRODUCT_TYPE_CODES = [
  "stickers",
  "posters",
  "brooches",
  "medals",
  "ps-keychains",
] as const;

export function defaultCategoryGroup(code: string): CategoryGroup {
  return (PRODUCT_TYPE_CODES as readonly string[]).includes(code) ? "type" : "theme";
}

/** A category row from the DB (bilingual, drives chips + filters). */
export interface CategoryInfo {
  code: string;
  nameAr: string;
  nameEn: string;
  icon: string;
  /** which store filter group the chip lives in — see CategoryGroup */
  group: CategoryGroup;
}

/**
 * Split a category list into the store's two filter groups, each keeping the
 * admin's `sort_order`. One pass, shared by the storefront and the two admin
 * editors so a chip can never appear in a different group depending on where
 * it is rendered.
 */
export function splitCategoryGroups<T extends { group: CategoryGroup }>(
  categories: T[],
): { types: T[]; themes: T[] } {
  const types: T[] = [];
  const themes: T[] = [];
  for (const c of categories) (c.group === "type" ? types : themes).push(c);
  return { types, themes };
}

/** A fandom row from the DB (bilingual, drives the store filter). */
export interface FandomInfo {
  code: string;
  nameAr: string;
  nameEn: string;
}

/**
 * A second-level taxonomy nested under a category (Video Games → PS5, PC…).
 * Admin-managed like categories/fandoms, and drives the third store filter.
 */
export interface SubcategoryInfo {
  code: string;
  /** parent category code */
  categoryCode: string;
  nameAr: string;
  nameEn: string;
}

/**
 * How the product behaves in the store:
 *  - standard: images are angles of ONE product; single price (Minecraft medals)
 *  - package:  images are DISTINCT items the buyer picks from, each with its
 *              own optional price (stickers / posters / brooches)
 *  - tiered:   unit price depends on quantity via price tiers (disk medals)
 */
export type ProductKind = "standard" | "package" | "tiered";

/** One selectable item inside a package product. */
export interface ProductItem {
  id: string;
  imageUrl: string;
  nameAr: string;
  nameEn: string;
  /** null → inherits the parent product's price */
  price: number | null;
  /**
   * Units left of THIS design, or null when the column isn't in the database
   * yet. null means "not tracked", never "none left": schema and code land at
   * different times here, so mapping an absent column to 0 would read as sold
   * out and grey out every design in the shop the moment this deployed ahead of
   * its migration. Unknown has to fail open.
   */
  stock: number | null;
}

/** Units left of a design, treating "not tracked" as freely available. */
export function itemInStock(item: Pick<ProductItem, "stock">): boolean {
  return item.stock === null || item.stock > 0;
}

/**
 * The most of one thing a shopper may hold: the count left of the exact design
 * they picked, or of the product itself when it isn't a package.
 *
 * null means "no ceiling" — either the stock column isn't there yet, or the
 * design has already run out, in which case the line is refused outright rather
 * than clamped to zero. Clamping to zero would delete a line out from under
 * someone mid-edit; letting checkout name the reason is kinder and clearer.
 */
export function stockCeilingFor(
  product: Pick<Product, "items"> | undefined,
  itemId?: string,
): number | null {
  if (!product) return null;
  const stock = itemId
    ? product.items.find((i) => i.id === itemId)?.stock
    : (product as Product).stock;
  return stock != null && stock > 0 ? stock : null;
}

/**
 * Under this many pieces, a product is flagged as running low — in the
 * inventory list and in the dashboard's KPI card, from this one definition.
 * It used to live inside dashboard_stats() where nothing could see it.
 *
 * Named "below" and compared with `<`, so the boundary can't drift: 4 is low,
 * 5 is not. Zero is counted as out of stock, not low, at both call sites.
 */
export const LOW_STOCK_BELOW = 5;

/**
 * Pieces on the shelf for a whole product: a package counts its designs, and
 * anything else counts itself.
 *
 * This is the number that matters now, and it's why the dashboard's stock KPIs
 * are worked out in the app rather than read from dashboard_stats(). That RPC
 * predates per-design stock, so it can only be reading products.stock — a
 * column that means nothing for a package. Every order taken drags a package's
 * own stock down while its designs stay full, so packages drift into the
 * "out of stock" count and sit there. No amount of resetting the data fixes
 * that; the sum is the only honest figure.
 *
 * null means not tracked (the column isn't there yet) — never zero.
 */
export function totalStockFor(p: Product): number | null {
  if (p.kind === "package" && p.items.length > 0) {
    const counted = p.items.filter((i) => i.stock != null);
    if (counted.length === 0) return null;
    return counted.reduce((sum, i) => sum + (i.stock ?? 0), 0);
  }
  return p.stock ?? null;
}

/**
 * The things the shop actually keeps count of, for one product: each design of
 * a package, or the product itself for anything else. This is the same split
 * the database moves stock by (admin_set_order_stock groups by product_id,
 * item_id) and the restock queue lists by — the one "shelf unit".
 *
 * WHY THIS EXISTS: every dashboard count used to be per PRODUCT, through
 * totalStockFor(). For a package that is the SUM of its designs, so a design
 * that had run out inside a package of twenty was invisible — the package
 * still read "95", never turned red, and the "out of stock" tile never moved.
 * The admin could see designs greyed out on the storefront that the dashboard
 * insisted were fine. Counting the units the shop actually stocks is the only
 * figure that agrees with what the customer is shown.
 *
 * Untracked units (null) are left out, as everywhere else: unknown is not zero.
 */
export function stockUnitsFor(p: StockShape): number[] {
  if (p.kind === "package" && p.items.length > 0) {
    return p.items.flatMap((i) => (i.stock == null ? [] : [i.stock]));
  }
  return p.stock == null ? [] : [p.stock];
}

/**
 * The least a thing has to be for its stock to be counted: what kind it is, and
 * the counts of it and its designs.
 *
 * Deliberately looser than `Pick<Product, …>` so the server can answer "how
 * much is on the shelf" from a four-column query instead of hydrating a whole
 * catalogue of products, images and categories to count to two. A full
 * `Product` satisfies it structurally, so the dashboard, the inventory filter
 * and the storefront all reach the same verdict through the same three
 * functions — which is the point. See lib/data/stock.ts.
 */
export interface StockShape {
  kind: ProductKind;
  items: { stock: number | null }[];
  stock?: number | null;
}

/** How many of a product's shelf units are at zero. */
export function outOfStockUnits(p: StockShape): number {
  return stockUnitsFor(p).filter((n) => n <= 0).length;
}

/** How many of a product's shelf units are below the low-stock line but not out. */
export function lowStockUnits(p: StockShape): number {
  return stockUnitsFor(p).filter((n) => n > 0 && n < LOW_STOCK_BELOW).length;
}

/**
 * Whether a package has anything left to sell. A package is only sold out once
 * every one of its designs is — a single design running out must not take the
 * whole product off the shelf.
 */
export function packageSoldOut(p: Pick<Product, "kind" | "items">): boolean {
  if (p.kind !== "package" || p.items.length === 0) return false;
  return p.items.every((i) => !itemInStock(i));
}

/**
 * Whether a product is out of stock, from the count rather than the flag.
 *
 * `products.sold_out` is written by the DATABASE when stock reaches zero and is
 * never cleared when stock comes back. Nothing in this app writes it — the
 * editor has no control for it and upsertProductAction doesn't touch it — so
 * once it was set there was no way to unset it: restocking a product to 5 left
 * it greyed out and unbuyable with "5" showing on it.
 *
 * The count is the thing the admin actually controls, so the count decides.
 * A tracked stock therefore overrides the flag entirely, and marking something
 * unavailable by hand is done by setting its stock to 0 — one number, one
 * meaning. The flag is still honoured for anything with no count at all.
 */
export function isSoldOut(p: Product): boolean {
  // A package is its designs; the row's own stock and flag say nothing about it.
  if (p.kind === "package" && p.items.length > 0) return packageSoldOut(p);
  if (p.stock != null) return p.stock <= 0;
  return p.soldOut ?? false;
}

/** "min_qty and above → this unit price". */
export interface PriceTier {
  minQty: number;
  unitPrice: number;
}

/** A rung of the GLOBAL by-count volume ladder (shared across all products). */
export interface VolumeTier {
  minQty: number;
  unitPrice: number;
}

/** Store-wide config: delivery fees + the landing-page stat numbers. */
export interface SiteSettings {
  deliveryFeeDefault: number;
  deliveryFeeKarbala: number;
  /**
   * Per-province delivery fees, by province code — the admin's own map, which
   * overrides both numbers above for any province it names.
   *
   * Empty when `province_delivery_fees` isn't in the database yet, and that is
   * exactly what makes this safe to deploy ahead of its migration: an empty map
   * falls every province back through `deliveryFeeFor()` to the old
   * Karbala-vs-the-rest rule, which is what the shop charges today. A province
   * the admin has never priced behaves the same way, permanently — the map is
   * a set of exceptions, not a table that has to be complete.
   */
  deliveryFees: Record<string, number>;
  /** admin switch for the delivery banner under the home-page hero */
  deliveryNoticeActive: boolean;
  /**
   * Master switches for the waterproof add-on, one per side of the shop:
   * catalogue products and custom design requests. They hide the option
   * outright rather than zeroing its price — a switched-off add-on is one the
   * shop cannot currently do, not a free one.
   *
   * Default true, and true whenever the columns aren't in the database yet, so
   * the shop keeps behaving exactly as it does today until an admin says
   * otherwise (see AGENTS.md — schema and code land in either order).
   */
  waterproofProductsActive: boolean;
  waterproofCustomActive: boolean;
  statFollowers: string;
  statProducts: string;
  statRating: string;
  /**
   * The seasonal dress the admin has switched on ("none" when off). Falls back
   * to SEASON_FALLBACK while the column doesn't exist yet — see lib/seasons.ts.
   */
  season: SeasonId;
  /** The admin's message under the home-page hero (see lib/seasons.ts). */
  homeNote: HomeNote;
}

/**
 * What delivery costs to one province; mirrors place_order().
 *
 * Three steps, most specific first:
 *   1. the admin's own fee for that province, when they've set one;
 *   2. the Karbala rate, the one province that had a column of its own;
 *   3. the all-provinces default.
 *
 * Step 1 is skipped entirely on a database without the fees table, so the
 * storefront quotes exactly what it quotes today until the migration lands and
 * the admin fills the map in. A fee of 0 is a real answer (free delivery to
 * that province), which is why this tests for a missing KEY and not for a
 * falsy number.
 */
export function deliveryFeeFor(provinceCode: string | null | undefined, s: SiteSettings): number {
  if (provinceCode) {
    const own = s.deliveryFees?.[provinceCode];
    if (typeof own === "number") return own;
  }
  return provinceCode === "karbala" ? s.deliveryFeeKarbala : s.deliveryFeeDefault;
}

export type OfferKind = "bundle" | "cart_percent" | "cart_delivery" | "flash";

/**
 * Which products a flash or bundle offer covers. "product" is the original
 * one-product offer; "category" covers every product in one category, including
 * ones added after the offer was made; "all" is the whole catalogue.
 *
 * Every offer reads as "product" on a database that hasn't run
 * docs/offer-scope.sql, which is exactly how those offers already behave.
 */
export type OfferScope = "product" | "category" | "all";

/** A live promotion from the offers engine (RLS already filtered to live ones). */
export interface Offer {
  id: string;
  kind: OfferKind;
  titleAr: string;
  titleEn: string;
  productId: string | null;
  scope: OfferScope;
  /** set when scope is "category" */
  categoryCode: string | null;
  buyQty: number | null;
  freeQty: number | null;
  minCartTotal: number | null;
  percent: number | null;
  deliveryFee: number | null;
  endsAt: string | null;
}

export interface Product {
  id: string;
  nameAr: string;
  nameEn: string;
  /** short bilingual sub label shown under the title */
  subAr: string;
  subEn: string;
  price: number;
  emoji: string;
  /**
   * The thumbnail: the one picture that stands for this product in cards, cart
   * lines, order rows and search results. Falls back to the emoji when empty.
   *
   * The admin CHOOSES it in the editor — it is not `images[0]`. It used to be,
   * which meant the only way to change the thumbnail was to delete and re-upload
   * photos until the right one happened to land first. It is stored in its own
   * column (`products.image_url`) and is always one of `images`; see
   * `coverImageOf()` for what happens when it names a photo that has since been
   * removed.
   */
  image?: string;
  /** all product images (Supabase Storage / CDN), in the admin's order. */
  images: string[];
  /**
   * Print masters, index-aligned with `images`: `printImages[i]` is the file to
   * send to the cutter for `images[i]`, and "" where that photo has none.
   *
   * The two exist because they are two different pictures of one design. The
   * catalogue photo is styled to sell — a sticker on a laptop, a poster on a
   * wall, capped at display resolution. The print master is the artwork alone,
   * at print resolution, bleed and all. The shop was keeping those in a phone
   * gallery and matching them up by eye at production time.
   *
   * Aligned by index rather than paired in a table because the editor rebuilds
   * both arrays from the same rows in one pass, so they cannot drift — and
   * because it needs no new table. Empty for a product with no print files, and
   * on a database without the column, so the shop behaves as it does today
   * until the migration lands. Read it through `printImageFor()`, which matches
   * by URL and so survives a reorder.
   */
  printImages: string[];
  /** the product's own mp3, played while its window is open; absent = none */
  musicUrl?: string;
  musicTitle?: string;
  /** how loud, 5 to 100; absent = DEFAULT_VOLUME */
  musicVolume?: number;
  /** accent color — backgrounds/pills are derived from it via color-mix */
  color: string;
  /** primary category (= categories[0]) — kept for compatibility */
  category: Category;
  /** all category codes the product belongs to */
  categories: string[];
  /** subcategory codes (second-level taxonomy under the categories) */
  subcategories: string[];
  fandoms: Fandom[];
  badge?: Badge;
  waterproof?: boolean;
  /** extra IQD per unit when the buyer selects the waterproof variant */
  waterproofSurcharge: number;
  /** posters: buyer may upload their own artwork for printing */
  allowCustomImage: boolean;
  /** sold large and small. `price`, or the design's own, is the large one's */
  twoSizes?: boolean;
  /** a small one's price, whichever the design; absent = same as large */
  priceSmall?: number;
  /** behavior selector — see ProductKind */
  kind: ProductKind;
  /** package contents (kind === "package"); ordered */
  items: ProductItem[];
  /** volume-pricing ladder (kind === "tiered"); ascending minQty */
  tiers: PriceTier[];
  soldOut?: boolean;
  /** admin/inventory only — whether the product is visible in the storefront */
  isActive?: boolean;
  /** admin/inventory only — units in stock */
  stock?: number;
  /** 0–90; > 0 shows the sale UI and is charged server-side at checkout */
  discountPercent: number;
  /** fixed IQD off (alternative to discountPercent; the better of the two wins) */
  discountFixed: number;
  /** priced by the GLOBAL volume ladder based on total count across the order */
  volumePriced: boolean;
  /** admin-curated: shown in the homepage "featured picks" showcase section */
  isFeatured: boolean;
  /** admin's curated ordering (higher = shown first) */
  order: number;
  /** ISO timestamp the row was created — drives the real "Just landed" rail */
  createdAt: string;
  descAr: string;
  descEn: string;
  tags: string[];
}

/* ------------------------- Thumbnail & print files ----------------------- */

/**
 * Which of a product's photos is its thumbnail.
 *
 * The admin's choice wins, and `images[0]` is only the fallback — for a product
 * saved before the picker existed (where the stored cover IS the first photo
 * anyway), and for the one case the choice can go stale: a cover naming a photo
 * that is no longer in `images`, which SQL run by hand can leave behind. Falling
 * back beats rendering a thumbnail the product no longer has.
 *
 * `images.length === 0` keeps a stored cover as-is rather than discarding it,
 * so a legacy row carrying only `image_url` still shows its picture.
 */
export function coverImageOf(
  images: string[],
  storedCover: string | null | undefined,
): string | undefined {
  return storedCover || images[0];
}

/**
 * Which picture the CARD should show, from the two ways an admin can choose it.
 *
 *  - `special` — an image uploaded for the card alone, through the editor's own
 *    slot. It is deliberately NOT one of `images`: it never appears in the
 *    gallery or the lightbox, only on the card. A composite or branded shot
 *    that sells the product better than any single design does.
 *  - `starred` — one of the product's own photos, picked with the star. Checked
 *    against `images` so a star left pointing at a deleted photo falls through
 *    rather than naming a picture the product no longer has.
 *  - neither — the first photo, which is what the shop did before either
 *    control existed.
 *
 * The special image wins because it is the more specific statement: an admin
 * who uploaded one meant it for exactly this.
 */
export function cardImageOf(
  images: string[],
  special: string | null | undefined,
  starred: string | null | undefined,
): string | undefined {
  if (special) return special;
  if (starred && (images.length === 0 || images.includes(starred))) return starred;
  return images[0];
}

/**
 * Whether a stored card image is a SPECIAL one (uploaded for the card) rather
 * than one of the product's own photos.
 *
 * There is no column saying which it was, and none is needed: a URL that is not
 * in `images` can only have come from the card slot. That is what lets the
 * editor reopen showing the admin's choice in the right control.
 */
export function isSpecialCardImage(
  images: string[],
  stored: string | null | undefined,
): boolean {
  return !!stored && !images.includes(stored);
}

/**
 * The print master for one of a product's photos, or undefined when that photo
 * hasn't got one.
 *
 * Matched by URL rather than by the caller's own index, because the callers that
 * need this — an order line, a package design — hold a photo URL and nothing
 * else. It also means a reorder in the editor can't silently hand the admin the
 * wrong file to print, which an index passed across a module boundary could.
 */
export function printImageFor(
  /** the live catalogue entry; undefined for a retired or missing product */
  p: Pick<Product, "images" | "printImages"> | undefined,
  imageUrl: string | null | undefined,
): string | undefined {
  if (!p || !imageUrl) return undefined;
  const at = p.images.indexOf(imageUrl);
  if (at === -1) return undefined;
  return p.printImages[at] || undefined;
}

/* ------------------------------ Pricing --------------------------------- */
/** The price actually charged — best (lowest) of percent-off vs fixed-off. */
export function effectivePrice(
  p: Pick<Product, "price" | "discountPercent" | "discountFixed">,
): number {
  const afterPct =
    p.discountPercent > 0 ? Math.floor((p.price * (100 - p.discountPercent)) / 100) : p.price;
  const afterFixed = p.discountFixed > 0 ? Math.max(0, p.price - p.discountFixed) : p.price;
  return Math.min(afterPct, afterFixed);
}

/** Base tier unit price for a quantity (greatest minQty ≤ qty wins). */
export function tierUnitPrice(p: Pick<Product, "price" | "tiers">, qty: number): number {
  let best: number | null = null;
  let bestMin = 0;
  for (const t of p.tiers) {
    if (t.minQty <= qty && t.minQty >= bestMin) {
      best = t.unitPrice;
      bestMin = t.minQty;
    }
  }
  return best ?? p.price;
}

/**
 * The list price a product starts from BEFORE any discount — the cheapest rung
 * for tiered/package products. This is the number a sale strikes through.
 */
export function lowestBasePrice(p: Product): number {
  if (p.kind === "tiered" && p.tiers.length > 0) {
    return Math.min(...p.tiers.map((t) => t.unitPrice));
  }
  const small = smallPrice(p) ?? Infinity;
  if (p.kind === "package" && p.items.length > 0) {
    return Math.min(small, ...p.items.map((i) => i.price ?? p.price));
  }
  return Math.min(small, p.price);
}

/**
 * What a small one costs where that is a price of its own, or null. By-count and
 * tiered products cost what the count says, in either size.
 */
export const smallPrice = (p: Pick<Product, "twoSizes" | "priceSmall" | "kind" | "volumePriced">) =>
  p.twoSizes && p.kind !== "tiered" && !p.volumePriced ? (p.priceSmall ?? null) : null;

/**
 * The lowest price a product can be bought at — used for "from X" display.
 * Offer-blind on purpose: this is what the store's price filter and sort read,
 * so it stays a pure function of the row. Cards go through `discountView()`,
 * which also folds in live flash offers.
 */
export function lowestPrice(p: Product): number {
  const base = lowestBasePrice(p);
  return effectivePrice({ ...p, price: base });
}

/** Whether a package/tiered product has per-variant prices (show "from"). */
export function hasVariablePrice(p: Product): boolean {
  if (p.kind === "tiered") return p.tiers.length > 1;
  const small = smallPrice(p);
  if (small !== null && small !== p.price) return true;
  if (p.kind === "package") return p.items.some((i) => i.price !== null && i.price !== p.price);
  return false;
}

export const MAX_PRICE = 100000;
/** Lowest value the store's price slider (and the ?maxPrice= param) allows. */
export const MIN_PRICE = 1000;
/**
 * Where the store's price slider sits before the shopper touches it — the top
 * of the range, so nothing is ever hidden until they choose to narrow it. Also
 * the value omitted from the URL as "no price filter chosen".
 */
export const DEFAULT_MAX_PRICE = MAX_PRICE;

/**
 * An admin-made showcase rail on the home page. Any number of them can exist;
 * each renders as its own titled row between "most ordered" and "just landed",
 * ordered by `order`. A product may belong to several groups at once.
 */
export interface FeaturedGroup {
  id: string;
  nameAr: string;
  nameEn: string;
  /** admin's manual ordering (lower = higher up the page) */
  order: number;
  /** ids of the products in this group, in the admin's order */
  productIds: string[];
  /** what the rail's "show all" button filters the store by (null = no button) */
  linkScope: FeaturedLinkScope | null;
  /** the chosen filter codes — several are OR-ed, exactly like the store page */
  linkValues: string[];
}

/** Which store filter a rail's "show all" button targets. */
export type FeaturedLinkScope = "category" | "subcategory" | "fandom";

/**
 * The store URL a rail's "show all" button points at, or undefined when the
 * admin hasn't chosen a target (in which case no button is rendered).
 * Mirrors the query keys the store page reads.
 */
export function featuredGroupHref(group: {
  linkScope: FeaturedLinkScope | null;
  linkValues: string[];
}): string | undefined {
  if (!group.linkScope || group.linkValues.length === 0) return undefined;
  // Comma-separated is how the store reads a multi-select group, and commas are
  // legal unescaped in a query value — so the link stays readable when shared.
  return `/store?${group.linkScope}=${group.linkValues.map(encodeURIComponent).join(",")}`;
}

/** Category codes that can be waterproof (paper/vinyl products). */
export const WATERPROOF_CATEGORIES = ["stickers", "posters"];
export function canBeWaterproof(categoryCodes: string[]): boolean {
  return categoryCodes.some((c) => WATERPROOF_CATEGORIES.includes(c));
}

/**
 * Custom kinds that offer the waterproof finish. Mirrors place_order(), which
 * forces a brooch's flag to false whatever the request said.
 */
export const WATERPROOF_CUSTOM_KINDS: readonly string[] = ["sticker", "poster"];

/** How a line is printed, where that is a choice at all. */
export type Finish = "waterproof" | "regular";

/* --------------------------- Custom requests ---------------------------- */
/** Medals only exist as special orders (lib/special.ts); the rest predate them. */
export type CustomType = "brooch" | "sticker" | "poster" | "medal" | "disc" | "other";
/** What the classic per-image request takes. */
export type ClassicCustomType = Exclude<CustomType, "medal" | "disc" | "other">;

/**
 * A classic custom request, from before special orders took its place. Nothing
 * makes one any more, but a basket can still hold one. Its artwork is already
 * uploaded; `unitPrice` is a display-only estimate — place_order() re-prices it
 * from custom_pricing.
 */
export interface CustomCartRequest {
  /** client-generated id, only used to key/remove the line */
  id: string;
  type: ClassicCustomType;
  images: string[];
  description: string;
  waterproof: boolean;
  unitPrice: number;
  /**
   * An exact price for the WHOLE request, set by an admin, replacing
   * unitPrice × images. For requests the per-piece ladder can't price fairly —
   * six designs crammed onto one sticker sheet is not "one sticker".
   *
   * Only ever set from the admin-only control in the request modal, and
   * re-checked against is_admin() inside place_order: a customer who forges one
   * gets `forbidden_manual_price`, not a discount.
   */
  manualTotal?: number | null;
}

/**
 * An admin-only manual order line: a job that isn't in the catalogue at all —
 * a walk-in, a DM commission — described in free text and priced by hand.
 *
 * `customerName` / `addressLine` are collected here only to prefill the
 * checkout form; the order itself stores them the same way every other order
 * does. Nothing about this line is visible to, or creatable by, a customer.
 */
export interface ManualCartOrder {
  /** client-generated id, only used to key/remove the line */
  id: string;
  /** short label for the job, shown as the line's name */
  title: string;
  description: string;
  /** exact total for this line, in IQD */
  price: number;
  customerName: string;
  addressLine: string;
}

/** Distinct accent for custom requests everywhere (lists, badges, stats). */
export const CUSTOM_ORDER_COLOR = "#d946ef";

/**
 * Distinct accent for print masters, wherever they appear beside the catalogue
 * photo they belong to — the editor's paired slots and the admin's artwork
 * sets. Violet, deliberately none of the colours already carrying a meaning in
 * those two places: not the brand red, not the custom-request magenta, not the
 * waterproof sky, not the delivered green.
 */
export const PRINT_FILE_COLOR = "#7c3aed";

/**
 * Distinct accent for admin manual orders — deliberately not the custom-request
 * magenta and not the brand red, so an internally-created order is never
 * mistaken for either a customer's custom request or an ordinary sale.
 */
export const MANUAL_ORDER_COLOR = "#4f46e5";

export const CUSTOM_TYPE_LABEL: Record<CustomType, { ar: string; en: string }> = {
  brooch: { ar: "بروش", en: "Brooch" },
  sticker: { ar: "ستكر", en: "Sticker" },
  poster: { ar: "بوستر", en: "Poster" },
  medal: { ar: "ميدالية", en: "Medal" },
  disc: { ar: "ميدالية قرص", en: "Disc medal" },
  other: { ar: "قطعة خاصة", en: "Custom piece" },
};

/* ------------------------------- Orders -------------------------------- */
/**
 * The order's journey, in order. `preparing` (قيد التجهيز) sits between
 * accepted and shipped: the shop has committed to the order and is making it,
 * but it has not left yet.
 *
 * The ORDER of this union is the order of the journey, and `statusStep` below
 * depends on it. A status added in the middle must go in the middle here.
 */
export type OrderStatus =
  | "review"
  | "accepted"
  | "preparing"
  | "shipped"
  | "delivered";

export interface OrderItem {
  productId: string;
  /** the specific package design chosen, when the product is a package */
  itemId?: string;
  qty: number;
  /** bundle freebies included in qty but not charged */
  freeQty: number;
  unitPrice: number;
  lineTotal: number;
  nameAr: string;
  nameEn: string;
  itemNameAr?: string;
  itemNameEn?: string;
  waterproof: boolean;
  /** which one to make, for a product sold in two sizes */
  size?: PieceSize;
  customImageUrl?: string;
  note?: string;
  /**
   * Artwork belonging to THIS request alone. A basket can hold several custom
   * requests of different kinds, and they used to pool their images into one
   * flat `Order.customImages` — leaving the admin a merged grid with no way to
   * tell a sticker design from a brooch one. Grouping lives here now.
   *
   * Empty when the database hasn't got `order_items.custom_images` yet, in
   * which case the admin view falls back to the merged array.
   */
  customImages: string[];
  /**
   * What to make for a special order's line: the sheet size and how many
   * stickers are on it, copies of each design, medal sizes. Absent on every
   * other line, and on a database without docs/special-orders.sql.
   */
  spec?: OrderItemSpec;
  /** which kind of non-catalogue line this is, when it is one */
  customKind?: CustomType | "manual";
  /** exact line total an admin set by hand, overriding unitPrice × qty */
  manualTotal?: number;
}

export interface Order {
  code: string;
  date: string;
  tracking?: string;
  status: OrderStatus;
  customer: string;
  phone: string;
  /** optional backup number captured at checkout */
  phone2?: string;
  provinceCode?: string;
  addressLine?: string;
  notes?: string;
  offerNote?: string;
  items: OrderItem[];
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  total: number;
  /** custom design request (brooch/sticker/poster) — styled distinctly */
  isCustom: boolean;
  customType?: CustomType;
  customImages: string[];
  customWaterproof: boolean;
}

/**
 * The picture of what one order line actually is: the buyer's own upload (the
 * first one, for a custom request or a sticker sheet), else the package design
 * they picked, else the product's cover.
 *
 * Shared by the admin board and the customer's order history so both show the
 * same thing. A shopper who chose one design out of a twelve-design package
 * needs to see *that* design in their history, not the package cover — the
 * cover tells them nothing about which one is coming.
 *
 * `product` is the live catalogue entry, so a design the admin has since
 * retired falls back to the cover rather than to nothing.
 */
export function orderItemImage(
  item: Pick<OrderItem, "itemId" | "customImageUrl" | "customImages">,
  product: Pick<Product, "items" | "image"> | undefined,
): string | undefined {
  const upload = item.customImageUrl ?? item.customImages[0];
  if (upload) return upload;
  if (!product) return undefined;
  const design = item.itemId ? product.items.find((i) => i.id === item.itemId) : undefined;
  return design?.imageUrl || product.image;
}

/**
 * Whether one order line is printed waterproof, printed regular, or is
 * something the question doesn't arise for (a brooch, a medal, a manual job).
 *
 * The distinction matters because "regular" is a real instruction for a
 * sticker — cut it from the plain vinyl, not the laminated one — and a
 * meaningless one for a medal. The admin view says it out loud only where it
 * means something, so an order mixing waterproof and regular stickers reads as
 * two jobs rather than one blur, while a brooch line stays uncluttered.
 *
 * Decided per line, never from `Order.customWaterproof`: that flag is "any
 * custom line was waterproof", which is exactly the fact that can't tell two
 * sticker requests apart. `product` is the live catalogue entry, used only to
 * learn the category of a store line.
 */
export function orderItemFinish(
  item: Pick<OrderItem, "waterproof" | "customKind">,
  product: Pick<Product, "categories"> | undefined,
): Finish | null {
  if (item.waterproof) return "waterproof";
  const applies = item.customKind
    ? WATERPROOF_CUSTOM_KINDS.includes(item.customKind)
    : product
      ? canBeWaterproof(product.categories)
      : false;
  return applies ? "regular" : null;
}

/**
 * What an order line's `qty` is actually counting. The two are NOT the same
 * number and must never be shown the same way.
 *
 *  - "copies" — a catalogue line. The shopper pressed + until it said 3, and
 *    the shop makes THREE of one design. This is a replicate count: the thing
 *    an admin can get wrong by packing one.
 *  - "pieces" — a custom request. `qty` is how many artwork files the customer
 *    uploaded: sixteen stickers means sixteen DIFFERENT designs, printed once
 *    each. There is no + on a custom request anywhere in the cart, so its qty
 *    can never mean "make sixteen of these".
 *
 * Showing a custom line's sixteen as "×16" tells the admin to print ninety-six
 * stickers. The multiplier belongs to copies alone; pieces get counted, not
 * multiplied. A manual line is an ordinary priced job, so it counts copies.
 */
export type QtyMeaning = "copies" | "pieces";

export function qtyMeaning(item: Pick<OrderItem, "customKind" | "productId">): QtyMeaning {
  // A manual job is priced and made like any other line.
  if (item.customKind === "manual") return "copies";
  if (item.customKind) return "pieces";
  /**
   * No kind recorded. `custom_kind` arrived after the shop had already taken
   * custom orders, so the oldest requests carry none — and reading them by the
   * kind alone filed them as catalogue lines, which turned a request for
   * seventy-four sticker designs into an instruction to make seventy-four
   * copies of one. The honest test is the product: a line with nothing in the
   * catalogue behind it is a custom request whatever its kind column says.
   */
  return item.productId ? "copies" : "pieces";
}

/**
 * Map an order status to the active tracker step index (0..4).
 *
 * Exhaustive by type: `Record<OrderStatus, number>` means adding a status to
 * the union above without giving it a step here is a compile error, not a
 * runtime `undefined` that quietly lights up step zero.
 */
export const statusStep: Record<OrderStatus, number> = {
  review: 0,
  accepted: 1,
  preparing: 2,
  shipped: 3,
  delivered: 4,
};

export const statusStyle: Record<OrderStatus, { key: DictKey; color: string }> = {
  review: { key: "status.review", color: "#f59e0b" },
  accepted: { key: "status.accepted", color: "#8b5cf6" },
  // Indigo, chosen to sit visibly between the purple of accepted and the teal
  // of shipped — the two it is most often compared against at a glance on the
  // board — while staying clear of the amber that already means "review".
  preparing: { key: "status.preparing", color: "#6366f1" },
  shipped: { key: "status.shipped", color: "#0ea5a4" },
  delivered: { key: "status.delivered", color: "#22c55e" },
};
