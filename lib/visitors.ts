import type { DictKey } from "./i18n";
import type { CategoryInfo } from "./products";

/** What the report can draw over time. `goods` is money: sales after discounts,
 *  without delivery. */
export const MEASURES = ["visitors", "orders", "goods"] as const;
export type Measure = (typeof MEASURES)[number];
export type Amounts = Record<Measure, number>;

/** Whole days by Baghdad's calendar, both ends included, as YYYY-MM-DD. */
export interface Period {
  from: string;
  to: string;
}

/**
 * What the shop did over a period (docs/00-RUN-THIS.sql, shop_report()), which
 * comes back cut to what there is: from the first order to today. Counts
 * browsers, never people: a visit carries a random number its browser made for
 * itself, the app it was opened from and the kind of phone, and nothing else.
 */
export interface ShopReport extends Period {
  /** The shop's first day: no period starts before it. */
  first: string;
  /** What one entry of `series` stands for. */
  grain: "hour" | "day" | "week" | "month";
  /** COUNTING_SINCE, when that cut the visits short, and whether any are left. */
  since: string | null;
  counted: boolean;

  visitors: number;
  /** pages opened: one per page per visit */
  visits: number;
  /** of those visitors, the ones never seen before the period */
  newVisitors: number;
  /** orders placed while visits were counted, for the order rate */
  countedOrders: number;

  orders: number;
  goods: number;
  discount: number;
  delivery: number;
  pieces: number;
  /** orders with the customer's own designs */
  customOrders: number;
  /** phone numbers that ordered, and those of them ordering for the first time */
  buyers: number;
  newBuyers: number;

  /** the same length of time just before; null when it can't be compared */
  previous: Record<Measure | "visits", number | null>;
  /** `at` is the hour, day, or first day of the week or month: YYYY-MM-DDTHH */
  series: (Amounts & { at: string; visits: number })[];
  /** by hour of the day, 0 to 23 */
  hours: Amounts[];
  /** an average day of each, Sunday first */
  weekdays: Amounts[];
  pages: { path: string; visitors: number; visits: number }[];
  sources: { name: string; visitors: number }[];
  devices: { name: string; visitors: number }[];
  provinces: { code: string | null; orders: number; goods: number }[];
  products: { id: string; nameAr: string; nameEn: string; pieces: number; goods: number }[];
  clients: { total: number; fresh: number; buyers: number; repeat: number };
}

/**
 * The first day every visitor was counted, by Baghdad's calendar. Until then
 * only browsers that had ordered or tried a coupon were, so a number from before
 * it means something else and is never set beside one from after it.
 */
export const COUNTING_SINCE = "2026-12-28";

const DAY = 86_400_000;
/** Iraq is UTC+3 all year: no summer time to follow. */
const BAGHDAD = 3 * 3_600_000;

export const baghdadToday = () => new Date(Date.now() + BAGHDAD).toISOString().slice(0, 10);
export const shiftDay = (day: string, by: number) => new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10);
export const daysIn = (p: Period) => (Date.parse(p.to) - Date.parse(p.from)) / DAY + 1;

/** A day that exists, written the way the report wants it. */
export const isDay = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(Date.parse(v)) && shiftDay(v, 0) === v;

/** The periods one tap away. Any other is picked by its two dates. */
export const PRESETS = ["today", "yesterday", "week", "month", "quarter", "all"] as const;
export type Preset = (typeof PRESETS)[number];
export const PRESET_KEY: Record<Preset, DictKey> = {
  today: "dash.report.today",
  yesterday: "dash.report.yesterday",
  week: "dash.report.week",
  month: "dash.report.month",
  quarter: "dash.report.quarter",
  all: "dash.report.all",
};

/** Holds the quick period picked last, so the report opens on it next time. */
export const PRESET_COOKIE = "rofoof_report";
export const isPreset = (v: unknown): v is Preset => (PRESETS as readonly unknown[]).includes(v);

export function presetPeriod(preset: Preset): Period {
  const today = baghdadToday();
  const last = (days: number) => ({ from: shiftDay(today, 1 - days), to: today });
  switch (preset) {
    case "today":
      return last(1);
    case "yesterday":
      return { from: shiftDay(today, -1), to: shiftDay(today, -1) };
    case "week":
      return last(7);
    case "month":
      return last(30);
    case "quarter":
      return last(90);
    case "all":
      return { from: "2020-01-01", to: today };
  }
}

/** The one-tap period that covers these same days, if there is one. */
export const presetOf = (p: Period): Preset | null =>
  PRESETS.find((id) => {
    const quick = presetPeriod(id);
    return quick.from === p.from && quick.to === p.to;
  }) ?? null;

/** The report opened on a period picked somewhere else, like the overview's. */
export const reportHref = (p: Period) => `/dashboard/customers?from=${p.from}&to=${p.to}`;

/** The period such an address asks for, up to today; null when it names none. */
export function askedPeriod(from: unknown, to: unknown): Period | null {
  const today = baghdadToday();
  return isDay(from) && isDay(to) && from <= to && from <= today ? { from, to: to < today ? to : today } : null;
}

const PAGE_KEY: Record<string, DictKey> = {
  "/": "nav.home",
  "/store": "nav.store",
  "/special": "special.page.title",
  "/orders": "nav.orders",
  "/favorites": "nav.favorites",
  "/profile": "profile.title",
  "/login": "auth.login",
};

/** A page's name as the shop knows it, or its address when it has none. */
export function pageName(
  path: string,
  categories: CategoryInfo[],
  t: (key: DictKey) => string,
  lang: "ar" | "en",
): string {
  const key = PAGE_KEY[path];
  if (key) return t(key);
  const code = path.match(/^\/section\/([^/]+)$/)?.[1];
  const category = code && categories.find((c) => c.code === code);
  if (category) return lang === "ar" ? category.nameAr : category.nameEn || category.nameAr;
  return path;
}

/** What visit-tracker.tsx writes for the places it knows. Anywhere else is the
 *  site's own address, which is its name. */
export const SOURCE_KEY: Record<string, DictKey> = {
  instagram: "dash.report.src.instagram",
  facebook: "dash.report.src.facebook",
  tiktok: "dash.report.src.tiktok",
  telegram: "dash.report.src.telegram",
  whatsapp: "dash.report.src.whatsapp",
  snapchat: "dash.report.src.snapchat",
  youtube: "dash.report.src.youtube",
  google: "dash.report.src.google",
  app: "dash.report.src.app",
  direct: "dash.report.src.direct",
};
export const DEVICE_KEY: Record<string, DictKey> = {
  android: "dash.report.dev.android",
  iphone: "dash.report.dev.iphone",
  computer: "dash.report.dev.computer",
};
