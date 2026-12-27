import type { OrderStatus, Product } from "./products";

/**
 * What the bell shows, and what of it is new.
 *
 * Three things ring it: an order moving on, a message from the shop, and
 * products added since the last look. The first two come from /api/bell; the
 * third is already in the page, with the catalogue. "New" is decided on the
 * device, against marks it keeps in localStorage — so it needs no account — and
 * always by comparing the server's own times with each other, because a phone's
 * clock can be hours out.
 */

export interface BellOrder {
  code: string;
  status: OrderStatus;
  createdAt: string;
  /** when the status last moved; null for an order from before that was kept */
  movedAt: string | null;
}

export interface BellMessage {
  id: string;
  at: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  /** a path in the shop, or "" */
  link: string;
}

export interface BellFeed {
  orders: BellOrder[];
  messages: BellMessage[];
  /** the server's clock when it answered */
  now: string;
}

/** What this device has already been shown. */
export interface BellSeen {
  /** each order's status at the last look */
  orders: Record<string, OrderStatus>;
  /** the newest message seen */
  message: string;
  /** the newest product seen… */
  product: string;
  /** …and the newest before that, so the last batch stays on the list, read */
  productFrom: string;
}

export type BellItem = { key: string; at: string; unread: boolean } & (
  | { kind: "order"; order: BellOrder }
  | { kind: "message"; message: BellMessage }
  | { kind: "products"; products: Product[] }
);

const DAY = 24 * 60 * 60 * 1000;
/** A batch of new products stops being news after this long. */
const PRODUCTS_FRESH_MS = 30 * DAY;
/** How far back a first-time visitor's messages still count as new. */
const FIRST_LOOK_MS = 7 * DAY;

const ms = (iso: string) => Date.parse(iso) || 0;
const newer = (a: string, b: string) => (ms(a) > ms(b) ? a : b);

export const newestProduct = (products: Product[]) =>
  products.reduce((latest, p) => newer(p.createdAt, latest), "");

/** The marks a device starts with: the whole catalogue is not news to someone
 *  who has just arrived, but this week's messages are. */
export function firstLook(feed: BellFeed, products: Product[]): BellSeen {
  const product = newestProduct(products);
  return {
    orders: {},
    message: new Date(ms(feed.now) - FIRST_LOOK_MS).toISOString(),
    product,
    productFrom: product,
  };
}

/** The marks once everything in `feed` and `products` has been shown. */
export function caughtUp(feed: BellFeed, products: Product[], seen: BellSeen): BellSeen {
  const newest = newestProduct(products);
  const more = ms(newest) > ms(seen.product);
  return {
    orders: Object.fromEntries(feed.orders.map((o) => [o.code, o.status])),
    message: feed.messages.reduce((latest, m) => newer(m.at, latest), seen.message),
    product: more ? newest : seen.product,
    productFrom: more ? seen.product : seen.productFrom,
  };
}

export function bellItems(feed: BellFeed, products: Product[], seen: BellSeen): BellItem[] {
  const items: BellItem[] = [];

  for (const order of feed.orders) {
    items.push({
      kind: "order",
      key: `order:${order.code}`,
      at: order.movedAt ?? order.createdAt,
      // They were there when they placed it: "under review" is not news.
      unread: order.status !== "review" && seen.orders[order.code] !== order.status,
      order,
    });
  }

  for (const message of feed.messages) {
    items.push({
      kind: "message",
      key: `message:${message.id}`,
      at: message.at,
      unread: ms(message.at) > ms(seen.message),
      message,
    });
  }

  const batch = products
    .filter((p) => ms(p.createdAt) > ms(seen.productFrom))
    .sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
  if (batch.length > 0 && ms(feed.now) - ms(batch[0].createdAt) < PRODUCTS_FRESH_MS) {
    items.push({
      kind: "products",
      key: "products",
      at: batch[0].createdAt,
      unread: ms(batch[0].createdAt) > ms(seen.product),
      products: batch,
    });
  }

  return items.sort((a, b) => ms(b.at) - ms(a.at));
}

/* ------------------------------- on the device ------------------------------ */

const KEY = "rofoof.bell";
/** The same, for a browser that won't store anything: good until the reload. */
let memory: BellSeen | null = null;

export function readSeen(): BellSeen | null {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<BellSeen> | null;
    if (!s || typeof s !== "object") return memory;
    return {
      orders: s.orders && typeof s.orders === "object" ? s.orders : {},
      message: String(s.message ?? ""),
      product: String(s.product ?? ""),
      productFrom: String(s.productFrom ?? s.product ?? ""),
    };
  } catch {
    return memory;
  }
}

export function writeSeen(seen: BellSeen) {
  memory = seen;
  try {
    localStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    /* storage blocked: see `memory` */
  }
}
