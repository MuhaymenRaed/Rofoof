import type { DictKey } from "./i18n";
import type { CategoryInfo } from "./products";

/**
 * What the shop's visits add up to over a period (docs/00-RUN-THIS.sql,
 * visitor_report()). Counts browsers, never people: a visit carries nothing but
 * an anonymous device number.
 */
export interface VisitorReport {
  visitors: number;
  /** pages opened: one per page per visit */
  visits: number;
  /** of those visitors, the ones never seen before the period */
  newVisitors: number;
  orders: number;
  /** the same length of time just before, to compare with */
  previous: { visitors: number; visits: number; orders: number };
  days: { day: string; visitors: number; visits: number; orders: number }[];
  /** visits by hour of the day in Iraq, 0 to 23 */
  hours: number[];
  pages: { path: string; visitors: number; visits: number }[];
  clients: { total: number; fresh: number; buyers: number; repeat: number };
}

/** The periods on offer, in days. */
export const REPORT_PERIODS = [7, 30, 90] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];
export const PERIOD_KEY: Record<ReportPeriod, DictKey> = {
  7: "dash.report.week",
  30: "dash.report.month",
  90: "dash.report.quarter",
};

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
