"use server";

import { requireAdmin } from "@/lib/auth/dal";
import { toAsciiDigits } from "@/lib/contact";
import { getVisitorReport, type VisitorReportResult } from "@/lib/data/visitors";
import { REPORT_PERIODS, type ReportPeriod } from "@/lib/visitors";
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

/** The visitors report for the last 7, 30 or 90 days. */
export async function loadVisitorReportAction(days: ReportPeriod): Promise<VisitorReportResult> {
  await requireAdmin();
  return getVisitorReport(REPORT_PERIODS.includes(days) ? days : 30);
}

const GRAINS: RangeGrain[] = ["day", "month", "year"];

/** Metrics for a picked day / month / year on the dashboard overview. */
export async function loadRangeStatsAction(
  fromIso: string,
  toIso: string,
  grain: RangeGrain,
): Promise<RangeStats> {
  await requireAdmin();
  if (!GRAINS.includes(grain)) grain = "month";
  return getRangeStats(fromIso, toIso, grain);
}
