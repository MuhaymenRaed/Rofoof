import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { baghdadToday, COUNTING_SINCE, daysIn, isDay, type Amounts, type Period, type ShopReport } from "@/lib/visitors";

export type ShopReportResult =
  | { ok: true; report: ShopReport }
  | { ok: false; error: "migration_missing" | "failed" };

/** What the overview shows of the report. */
export type VisitsResult =
  | ({ ok: true } & Pick<ShopReport, "visitors" | "visits" | "since" | "counted">)
  | Extract<ShopReportResult, { ok: false }>;

const n = (v: unknown) => Number(v ?? 0);
const orNull = (v: unknown) => (v == null ? null : Number(v));
const rows = (v: unknown) => (Array.isArray(v) ? (v as Record<string, unknown>[]) : []);
const amounts = (x: Record<string, unknown>): Amounts => ({
  visitors: n(x.visitors),
  orders: n(x.orders),
  goods: n(x.goods),
});

/** One entry per hour or weekday, zero where nothing happened. */
function slots(v: unknown, size: number): Amounts[] {
  const out = Array.from({ length: size }, () => amounts({}));
  for (const x of rows(v)) out[n(x.n)] = amounts(x);
  return out;
}

/** How many of each weekday a period holds, Sunday first. */
function weekdaysIn(p: Period): number[] {
  const out = new Array<number>(7).fill(0);
  const start = new Date(p.from).getUTCDay();
  for (let i = daysIn(p) - 1; i >= 0; i--) out[(start + i) % 7]++;
  return out;
}

/** An average, kept to one decimal while it is small enough for one to matter. */
function average(sum: number, days: number): number {
  const v = days > 0 ? sum / days : 0;
  return v < 10 ? Math.round(v * 10) / 10 : Math.round(v);
}

/**
 * Everything the report shows for a period, in one read.
 *
 * The caller has already checked for an admin. Read with the service role
 * because `page_views` is write-only to the public, and shop_report() may be run
 * by nobody else. Counted in the database: a busy month is more rows than the
 * API hands over at once.
 */
export async function getShopReport(period: Period): Promise<ShopReportResult> {
  const { data, error } = await createAdminClient().rpc("shop_report", {
    p_from: period.from,
    p_to: period.to,
    p_counted: COUNTING_SINCE,
  });
  if (error || !data) {
    // PGRST202: no such function yet.
    if (error?.code === "PGRST202" || error?.code === "42883") return { ok: false, error: "migration_missing" };
    console.error("[visitors] report:", error);
    return { ok: false, error: "failed" };
  }

  const d = data as Record<string, unknown>;
  const from = String(d.from);
  const to = String(d.to);
  const since = COUNTING_SINCE > from ? COUNTING_SINCE : null;
  const counted = COUNTING_SINCE <= to;
  const previous = (d.previous ?? {}) as Record<string, unknown>;
  const clients = (d.clients ?? {}) as Record<string, unknown>;
  const all = weekdaysIn({ from, to });
  const seen = counted ? weekdaysIn({ from: since ?? from, to }) : all;
  return {
    ok: true,
    report: {
      from,
      to,
      first: String(d.first ?? from),
      grain: d.grain as ShopReport["grain"],
      since,
      counted,
      visitors: n(d.visitors),
      visits: n(d.visits),
      newVisitors: n(d.new_visitors),
      countedOrders: n(d.counted_orders),
      orders: n(d.orders),
      goods: n(d.goods),
      discount: n(d.discount),
      delivery: n(d.delivery),
      pieces: n(d.pieces),
      customOrders: n(d.custom_orders),
      buyers: n(d.buyers),
      newBuyers: n(d.new_buyers),
      previous: {
        visitors: orNull(previous.visitors),
        visits: orNull(previous.visits),
        orders: orNull(previous.orders),
        goods: orNull(previous.goods),
      },
      series: rows(d.series).map((x) => ({ at: String(x.at), visits: n(x.visits), ...amounts(x) })),
      hours: slots(d.hours, 24),
      weekdays: slots(d.weekdays, 7).map((x, i) => ({
        visitors: average(x.visitors, seen[i]),
        orders: average(x.orders, all[i]),
        goods: Math.round(average(x.goods, all[i])),
      })),
      pages: rows(d.pages).map((x) => ({ path: String(x.path), visitors: n(x.visitors), visits: n(x.visits) })),
      sources: rows(d.sources).map((x) => ({ name: String(x.name), visitors: n(x.visitors) })),
      devices: rows(d.devices).map((x) => ({ name: String(x.name), visitors: n(x.visitors) })),
      provinces: rows(d.provinces).map((x) => ({
        code: x.code == null ? null : String(x.code),
        orders: n(x.orders),
        goods: n(x.goods),
      })),
      products: rows(d.products).map((x) => ({
        id: String(x.id),
        nameAr: String(x.name_ar ?? ""),
        nameEn: String(x.name_en ?? ""),
        pieces: n(x.pieces),
        goods: n(x.goods),
      })),
      clients: { total: n(clients.total), fresh: n(clients.fresh), buyers: n(clients.buyers), repeat: n(clients.repeat) },
    },
  };
}

/**
 * Who opened the shop in a period, for the overview. Taken from the report, so
 * the two screens can't show different numbers for the same days. Never throws:
 * the rest of the overview is worth showing without it.
 */
export async function getVisits(period: Period): Promise<VisitsResult> {
  // A year that is still being typed.
  if (!isDay(period?.from) || !isDay(period?.to)) return { ok: true, visitors: 0, visits: 0, since: null, counted: false };
  // Asked for days that haven't come yet, shop_report() answers with today's.
  if (period.from > baghdadToday()) return { ok: true, visitors: 0, visits: 0, since: null, counted: true };
  try {
    const result = await getShopReport(period);
    if (!result.ok) return result;
    const { visitors, visits, since, counted } = result.report;
    return { ok: true, visitors, visits, since, counted };
  } catch (error) {
    console.error("[visitors] overview:", error);
    return { ok: false, error: "failed" };
  }
}
