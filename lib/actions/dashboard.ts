"use server";

import { requireAdmin } from "@/lib/auth/dal";
import { toAsciiDigits } from "@/lib/contact";
import { getShopReport, type ShopReportResult } from "@/lib/data/visitors";
import { isDay, type Period } from "@/lib/visitors";
import {
  getCustomers,
  getRangeStats,
  type CustomersPage,
  type RangeGrain,
  type RangeStats,
} from "@/lib/data/dashboard";

/** Next page of the admin customers list (infinite scroll), or of a search in it. */
export async function loadMoreCustomersAction(offset: number, search = ""): Promise<CustomersPage> {
  await requireAdmin();
  return getCustomers(offset, 30, toAsciiDigits(String(search)).slice(0, 60));
}

/** The visitors and sales report for any days the admin picks, both included. */
export async function loadShopReportAction(from: string, to: string): Promise<ShopReportResult> {
  await requireAdmin();
  return isDay(from) && isDay(to) ? getShopReport({ from, to }) : { ok: false, error: "failed" };
}

const GRAINS: RangeGrain[] = ["day", "month", "year"];

/** Metrics for a picked day / month / year on the dashboard overview. */
export async function loadRangeStatsAction(
  fromIso: string,
  toIso: string,
  grain: RangeGrain,
  days: Period,
): Promise<RangeStats> {
  await requireAdmin();
  if (!GRAINS.includes(grain)) grain = "month";
  return getRangeStats(fromIso, toIso, grain, days);
}
