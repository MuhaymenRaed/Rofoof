import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ReportPeriod, VisitorReport } from "@/lib/visitors";

const DAY = 86_400_000;
/** Iraq is UTC+3 all year: no summer time to follow. */
const BAGHDAD = 3 * 3_600_000;

export type VisitorReportResult =
  | { ok: true; report: VisitorReport }
  | { ok: false; error: "migration_missing" | "failed" };

/**
 * The visits of the last `days` days, today included, in one read.
 *
 * The caller has already checked for an admin. Read with the service role
 * because `page_views` is write-only to the public, and visitor_report() may be
 * run by nobody else. Counted in the database: a busy month is more rows than
 * the API hands over at once.
 */
export async function getVisitorReport(days: ReportPeriod): Promise<VisitorReportResult> {
  const today = Math.floor((Date.now() + BAGHDAD) / DAY) * DAY - BAGHDAD;
  const { data, error } = await createAdminClient().rpc("visitor_report", {
    p_from: new Date(today - (days - 1) * DAY).toISOString(),
    p_to: new Date(today + DAY).toISOString(),
  });
  if (error || !data) {
    // PGRST202: no such function yet.
    if (error?.code === "PGRST202" || error?.code === "42883") return { ok: false, error: "migration_missing" };
    console.error("[visitors] report:", error);
    return { ok: false, error: "failed" };
  }

  const d = data as Record<string, unknown>;
  const n = (v: unknown) => Number(v ?? 0);
  const list = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
  const previous = (d.previous ?? {}) as Record<string, unknown>;
  const clients = (d.clients ?? {}) as Record<string, unknown>;
  const hours = new Array<number>(24).fill(0);
  for (const h of list(d.hours)) hours[n(h.hour)] = n(h.visits);
  return {
    ok: true,
    report: {
      visitors: n(d.visitors),
      visits: n(d.visits),
      newVisitors: n(d.new_visitors),
      orders: n(d.orders),
      previous: { visitors: n(previous.visitors), visits: n(previous.visits), orders: n(previous.orders) },
      days: list(d.days).map((x) => ({
        day: String(x.day),
        visitors: n(x.visitors),
        visits: n(x.visits),
        orders: n(x.orders),
      })),
      hours,
      pages: list(d.pages).map((x) => ({ path: String(x.path), visitors: n(x.visitors), visits: n(x.visits) })),
      clients: { total: n(clients.total), fresh: n(clients.fresh), buyers: n(clients.buyers), repeat: n(clients.repeat) },
    },
  };
}
