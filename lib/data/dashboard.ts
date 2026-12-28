import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { mapProduct, selectProducts, type ProductRowWithFandoms } from "./mappers";
import { type Product, type OrderStatus } from "@/lib/products";
import { getStockIndex, type StockFilter } from "./stock";

export interface TopProduct {
  id: string;
  nameAr: string;
  nameEn: string;
  sold: number;
  revenue: number;
}

export interface DashboardStats {
  inStock: number;
  totalProducts: number;
  lowStock: number;
  outOfStock: number;
  onDiscount: number;
  /**
   * Every account the shop has ever had.
   *
   * Counted straight from `profiles`, NOT from dashboard_stats(). The RPC's
   * `total_customers` cannot be verified from here — it is `is_admin()`-gated
   * and refuses the service role — and this tile sits beside a period panel
   * reporting the same population from `profiles`. Two "total clients" that
   * disagree on one screen is worse than one that is checkable, which is the
   * same call already made above for the stock counts.
   */
  totalClients: number;
  activeOrders: number;
  deliveredOrders: number;
  totalOrders: number;
  customOrders: number;
  customRevenue: number;
  /**
   * Admin-created manual orders, and the revenue on their lines specifically.
   *
   * Their own pair because `is_custom` is false for a manual order — it isn't a
   * customer's design request — so without this they contributed to the totals
   * while appearing nowhere as a category, which read as the stats not having
   * moved at all. Both are 0 until docs/manual-order-stats.sql runs.
   */
  manualOrders: number;
  manualRevenue: number;
  revenue: number;
  revenue30d: number;
  avgOrder: number;
  topProducts: TopProduct[];
}

const EMPTY_STATS: DashboardStats = {
  inStock: 0,
  totalProducts: 0,
  lowStock: 0,
  outOfStock: 0,
  onDiscount: 0,
  totalClients: 0,
  activeOrders: 0,
  deliveredOrders: 0,
  totalOrders: 0,
  customOrders: 0,
  customRevenue: 0,
  manualOrders: 0,
  manualRevenue: 0,
  revenue: 0,
  revenue30d: 0,
  avgOrder: 0,
  topProducts: [],
};

export interface WeeklyRevenuePoint {
  day: string;
  value: number;
}

/** Revenue split into what was earned on goods vs. what was collected for shipping. */
export interface RevenueSplit {
  /** Goods only: Σ max(subtotal − discount_total, 0) — discounts applied, delivery excluded. */
  products: number;
  /** Delivery fees collected. */
  delivery: number;
  /** products + delivery — what customers actually paid. */
  gross: number;
}

const EMPTY_SPLIT: RevenueSplit = { products: 0, delivery: 0, gross: 0 };

/**
 * All-time revenue split, summed from the money columns the order card itemises
 * (products − discount + delivery) rather than the stored `total`.
 *
 * Its own query because dashboard_stats() only exposes one combined revenue
 * figure; keeping both halves in a single pass means the products/delivery
 * breakdown is always internally consistent. Cancellations delete the order
 * row, so every row here is a live order.
 */
export async function getRevenueSplit(): Promise<RevenueSplit> {
  const supabase = await createSupabaseServerClient();
  const PAGE = 1000;
  const MAX_PAGES = 50; // 50k orders; guards against an unbounded loop
  let products = 0;
  let delivery = 0;

  for (let page = 0; page < MAX_PAGES; page++) {
    const from = page * PAGE;
    const { data, error } = await supabase
      .from("orders")
      .select("subtotal, discount_total, delivery_fee")
      .order("id") // stable key so paging can't repeat or skip rows
      .range(from, from + PAGE - 1);

    if (error) {
      console.error("[dashboard] revenueSplit:", error);
      return page === 0 ? EMPTY_SPLIT : { products, delivery, gross: products + delivery };
    }
    if (!data || data.length === 0) break;

    for (const row of data) {
      products += Math.max(Number(row.subtotal ?? 0) - Number(row.discount_total ?? 0), 0);
      delivery += Number(row.delivery_fee ?? 0);
    }
    if (data.length < PAGE) break;
  }

  return { products, delivery, gross: products + delivery };
}

export interface DashboardCustomer {
  id: string;
  name: string | null;
  /** null for a registered shopper who has no number on file yet */
  phone: string | null;
  phone2: string | null;
  /** from the profile's own default_province_code, not any one order's address */
  provinceCode: string | null;
  /** YYYY-MM-DD the account was made */
  joined: string | null;
  /** their latest order's status — null when they have not ordered yet */
  status: OrderStatus | null;
  orders: number;
  /** what all of those orders come to, delivery included */
  spent: number;
  /** how many of them carried a design of the customer's own */
  customOrders: number;
  /** where the last order went */
  address: string | null;
  /** the latest few, newest first */
  recent: { code: string; date: string; status: OrderStatus; total: number; custom: boolean }[];
}

/** KPI cards — aggregated in one round-trip via the dashboard_stats() RPC. */
export async function getDashboardStats(): Promise<DashboardStats> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("dashboard_stats");
  if (error || !data) {
    console.error("[dashboard] stats:", error);
    return EMPTY_STATS;
  }
  const d = data as Record<string, unknown>;
  const n = (key: string) => Number(d[key] ?? 0);
  const top = Array.isArray(d.top_products) ? (d.top_products as Record<string, unknown>[]) : [];

  /**
   * The three stock counts come from getStockIndex(), not from the RPC and not
   * from the public catalogue.
   *
   * dashboard_stats() predates per-design stock, so it can only count
   * products.stock — a column that means nothing for a package: every package
   * order drags it down while the designs stay full, so packages slide into
   * "out of stock" and never come back.
   *
   * Counting the cached catalogue instead was closer but still wrong in two
   * ways the admin could see: it read `is_active = true`, so a hidden product
   * that had run out was counted nowhere, and it read a five-minute cache, so
   * accepting an order moved the inventory list while this tile stood still.
   * The index reads the same live, whole-catalogue set the inventory list pages
   * through, so the two screens now answer the same question the same way.
   *
   * Everything else still comes from the RPC.
   */
  // Side by side: different tables, and the page needs both before it renders.
  const [{ counts }, clientsRes] = await Promise.all([
    getStockIndex(),
    createAdminClient().from("profiles").select("id", { count: "exact", head: true }),
  ]);

  return {
    inStock: counts.inStock,
    totalProducts: n("total_products"),
    lowStock: counts.lowUnits,
    outOfStock: counts.outUnits,
    onDiscount: n("on_discount"),
    totalClients: clientsRes.error ? 0 : clientsRes.count ?? 0,
    activeOrders: n("active_orders"),
    deliveredOrders: n("delivered_orders"),
    totalOrders: n("total_orders"),
    customOrders: n("custom_orders"),
    customRevenue: n("custom_revenue"),
    // Absent until the migration runs; n() reads a missing key as 0, so the
    // tiles simply show nothing rather than the page failing.
    manualOrders: n("manual_orders"),
    manualRevenue: n("manual_revenue"),
    revenue: n("revenue"),
    revenue30d: n("revenue_30d"),
    avgOrder: n("avg_order"),
    topProducts: top.map((t) => ({
      id: String(t.id ?? ""),
      nameAr: String(t.name_ar ?? ""),
      nameEn: String(t.name_en ?? ""),
      sold: Number(t.sold ?? 0),
      revenue: Number(t.revenue ?? 0),
    })),
  };
}

/** Orders per status — feeds the distribution pie chart. */
export async function getStatusCounts(): Promise<Record<OrderStatus, number>> {
  const supabase = await createSupabaseServerClient();
  const counts: Record<OrderStatus, number> = {
    review: 0,
    accepted: 0,
    preparing: 0,
    shipped: 0,
    delivered: 0,
  };
  const { data, error } = await supabase.from("orders").select("status").limit(2000);
  if (error || !data) {
    console.error("[dashboard] statusCounts:", error);
    return counts;
  }
  for (const row of data) {
    const s = row.status as OrderStatus;
    if (s in counts) counts[s] += 1;
  }
  return counts;
}

/** Last 7 days of revenue for the bar chart. */
export async function getWeeklyRevenue(): Promise<WeeklyRevenuePoint[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("daily_revenue")
    .select("day, revenue")
    .order("day", { ascending: false })
    .limit(7);

  if (error || !data) {
    console.error("[dashboard] weeklyRevenue:", error);
    return [];
  }

  return data
    .filter((r) => r.day)
    .reverse()
    .map((r) => ({
      day: new Date(`${r.day}T00:00:00`).toLocaleDateString("en-US", { weekday: "short" }),
      value: Number(r.revenue ?? 0),
    }));
}

/* --------------------------- Audience metrics --------------------------- */

/** Who was on the site in a period, and how many customers the shop has. */
export interface AudienceStats {
  /** accounts created inside the picked period */
  newClients: number;
  /** pages opened in the period */
  visits: number;
  /** distinct browsers behind those visits */
  visitors: number;
}

const EMPTY_AUDIENCE: AudienceStats = {
  newClients: 0,
  visits: 0,
  visitors: 0,
};

/**
 * Visits and the distinct browsers behind them, counted in the database by the
 * visitors report's own function: a busy month is more rows than the API hands
 * over at once, and the two screens can't disagree.
 *
 * A database without that function (docs/00-RUN-THIS.sql) still gets an answer:
 * `visits` is exact there too, being a count header, while `visitors` is a floor
 * once the period holds more rows than one read returns.
 */
async function countVisits(
  supabase: ReturnType<typeof createAdminClient>,
  fromIso: string,
  toIso: string,
): Promise<{ visits: number; visitors: number }> {
  const report = await supabase.rpc("visitor_report", { p_from: fromIso, p_to: toIso });
  if (!report.error && report.data) {
    const d = report.data as { visits?: number; visitors?: number };
    return { visits: Number(d.visits ?? 0), visitors: Number(d.visitors ?? 0) };
  }

  const { count, error } = await supabase
    .from("page_views")
    .select("id", { count: "exact", head: true })
    .gte("created_at", fromIso)
    .lte("created_at", toIso);
  if (error || !count) return { visits: 0, visitors: 0 };
  const { data } = await supabase
    .from("page_views")
    .select("visitor_id")
    .gte("created_at", fromIso)
    .lte("created_at", toIso);
  return { visits: count, visitors: new Set((data ?? []).map((r) => r.visitor_id)).size };
}

/**
 * Audience figures for a period: new accounts, total accounts, visits and
 * visitors.
 *
 * Read with the SERVICE-ROLE client on purpose. This is an admin-only screen,
 * and `page_views` is written by anonymous shoppers — giving it a read policy
 * as well as an insert policy would mean every visitor could read the shop's
 * traffic. Going around RLS here keeps the table write-only to the public.
 *
 * Every figure degrades to 0 on its own rather than failing the panel.
 */
export async function getAudienceStats(
  fromIso: string,
  toIso: string,
): Promise<AudienceStats> {
  try {
    const supabase = createAdminClient();

    const [newClientsRes, { visits, visitors }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .gte("created_at", fromIso)
        .lte("created_at", toIso),
      countVisits(supabase, fromIso, toIso),
    ]);

    return {
      newClients: newClientsRes.error ? 0 : newClientsRes.count ?? 0,
      visits,
      visitors,
    };
  } catch (error) {
    console.error("[dashboard] audienceStats:", error);
    return EMPTY_AUDIENCE;
  }
}

/* ------------------------- Ranged (date) metrics ------------------------ */

/** How the picked period is sliced for the chart. */
export type RangeGrain = "day" | "month" | "year";

export interface RangePoint {
  label: string;
  value: number;
}

export interface RangeStats {
  revenue: number;
  /** Goods only for this period — discounts applied, delivery excluded. */
  productRevenue: number;
  /** Delivery fees collected in this period. */
  deliveryRevenue: number;
  orders: number;
  avgOrder: number;
  delivered: number;
  customOrders: number;
  customRevenue: number;
  /**
   * Who was here, on the same clock as everything else in this object — so the
   * day/month/year filter moves the audience figures too, not just the money.
   * Every field is period-scoped without exception; all-time totals live on the
   * overview below, not in here.
   */
  audience: AudienceStats;
  series: RangePoint[];
}

const EMPTY_RANGE: RangeStats = {
  revenue: 0,
  productRevenue: 0,
  deliveryRevenue: 0,
  orders: 0,
  avgOrder: 0,
  delivered: 0,
  customOrders: 0,
  customRevenue: 0,
  audience: EMPTY_AUDIENCE,
  series: [],
};

const MONTHS_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Pre-seed every bucket of the period so gaps render as zero, not missing. */
function emptyBuckets(from: Date, grain: RangeGrain): Map<string, number> {
  const buckets = new Map<string, number>();
  if (grain === "day") {
    for (let h = 0; h < 24; h++) buckets.set(String(h).padStart(2, "0"), 0);
  } else if (grain === "month") {
    const days = new Date(from.getFullYear(), from.getMonth() + 1, 0).getDate();
    for (let d = 1; d <= days; d++) buckets.set(String(d), 0);
  } else {
    for (const m of MONTHS_SHORT) buckets.set(m, 0);
  }
  return buckets;
}

function bucketKey(date: Date, grain: RangeGrain): string {
  if (grain === "day") return String(date.getHours()).padStart(2, "0");
  if (grain === "month") return String(date.getDate());
  return MONTHS_SHORT[date.getMonth()];
}

/**
 * Order metrics for an arbitrary window, sliced one grain finer than the
 * period (a day by hour, a month by day, a year by month). Computed from the
 * orders table directly so no extra RPC/migration is needed.
 */
export async function getRangeStats(
  fromIso: string,
  toIso: string,
  grain: RangeGrain,
): Promise<RangeStats> {
  const supabase = await createSupabaseServerClient();
  // Side by side with the orders read: the two touch different tables and the
  // panel cannot render until it has both.
  const [{ data, error }, audience] = await Promise.all([
    supabase
      .from("orders")
      .select("total, subtotal, discount_total, delivery_fee, status, is_custom, created_at")
      .gte("created_at", fromIso)
      .lte("created_at", toIso)
      .limit(5000),
    getAudienceStats(fromIso, toIso),
  ]);

  if (error || !data) {
    console.error("[dashboard] rangeStats:", error);
    // The audience half may still have worked, so it is kept rather than
    // thrown away with the orders half.
    return { ...EMPTY_RANGE, audience };
  }

  const buckets = emptyBuckets(new Date(fromIso), grain);
  let revenue = 0;
  let productRevenue = 0;
  let deliveryRevenue = 0;
  let delivered = 0;
  let customOrders = 0;
  let customRevenue = 0;

  for (const row of data) {
    const total = Number(row.total ?? 0);
    revenue += total;
    productRevenue += Math.max(Number(row.subtotal ?? 0) - Number(row.discount_total ?? 0), 0);
    deliveryRevenue += Number(row.delivery_fee ?? 0);
    if (row.status === "delivered") delivered += 1;
    if (row.is_custom) {
      customOrders += 1;
      customRevenue += total;
    }
    const key = bucketKey(new Date(row.created_at), grain);
    buckets.set(key, (buckets.get(key) ?? 0) + total);
  }

  const orders = data.length;
  return {
    revenue,
    productRevenue,
    deliveryRevenue,
    orders,
    avgOrder: orders > 0 ? Math.round(revenue / orders) : 0,
    delivered,
    customOrders,
    customRevenue,
    audience,
    series: [...buckets].map(([label, value]) => ({ label, value })),
  };
}

export interface InventoryPage {
  products: Product[];
  hasMore: boolean;
}

/**
 * A page of products (including inactive) for inventory management. Fetches
 * `limit + 1` rows to detect `hasMore` without a separate count query.
 *
 * `filter` narrows the whole catalogue to the products holding an empty or a
 * low shelf unit — resolved on the SERVER, through getStockIndex(). It used to
 * be a client-side `.filter()` over whatever had been scrolled into memory,
 * which meant the answer depended on how far the admin had scrolled: with a
 * hundred products loaded thirty at a time, a design that ran out on page three
 * was not in the array the filter ran over, so the button reported one empty
 * product while there were two. Asking the server is the only way the count and
 * the list can be the whole shop.
 */
export async function getInventory(
  offset = 0,
  limit = 30,
  filter?: StockFilter,
): Promise<InventoryPage> {
  const supabase = await createSupabaseServerClient();

  if (filter) {
    const index = await getStockIndex();
    const ids = index[filter];
    const pageIds = ids.slice(offset, offset + limit);
    if (pageIds.length === 0) return { products: [], hasMore: false };

    const { data, error } = await selectProducts((select) =>
      supabase.from("products").select(select).eq("is_deleted", false).in("id", pageIds),
    );
    if (error || !data) {
      console.error("[dashboard] inventory(filter):", error);
      return { products: [], hasMore: false };
    }
    // `in` returns rows in the database's order, so the index's worst-first
    // ranking is reapplied here — otherwise the product with four dead designs
    // could sort below one with a single low design.
    const byId = new Map(
      (data as unknown as ProductRowWithFandoms[]).map((r) => [r.id, mapProduct(r)]),
    );
    const products = pageIds.flatMap((id) => {
      const p = byId.get(id);
      return p ? [p] : [];
    });
    return { products, hasMore: ids.length > offset + limit };
  }

  const { data, error } = await selectProducts((select) =>
    supabase
      .from("products")
      .select(select)
      .eq("is_deleted", false) // deleted products are soft-deleted; never list them
      .order("sort_order", { ascending: false })
      .range(offset, offset + limit),
  );

  if (error || !data) {
    console.error("[dashboard] inventory:", error);
    return { products: [], hasMore: false };
  }
  const rows = data as unknown as ProductRowWithFandoms[];
  const hasMore = rows.length > limit;
  return { products: rows.slice(0, limit).map(mapProduct), hasMore };
}

export interface CustomersPage {
  customers: DashboardCustomer[];
  hasMore: boolean;
}

interface AdminCustomerRow {
  id: string;
  name: string | null;
  phone: string | null;
  province_code: string | null;
  status: OrderStatus | null;
  orders: number;
}

/** How many of a customer's orders their row lists. */
const RECENT_ORDERS = 5;

/**
 * Everything else worth knowing about these customers: when they joined, what
 * they have spent, where their orders go. Two reads for the whole page of them.
 *
 * With the service role, because profiles are private to their owners; every
 * caller has checked for an admin first. If it fails, the list still stands
 * with what admin_customers() said.
 */
async function withDetails(rows: AdminCustomerRow[]): Promise<DashboardCustomer[]> {
  const ids = rows.map((r) => r.id);
  const admin = createAdminClient();
  const [profiles, orders] = await Promise.all([
    admin.from("profiles").select("id, phone2, created_at").in("id", ids),
    admin
      .from("orders")
      .select("user_id, code, status, created_at, subtotal, discount_total, delivery_fee, is_custom, address_line")
      .in("user_id", ids)
      .eq("is_deleted", false)
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);
  if (profiles.error) console.error("[dashboard] customer profiles:", profiles.error);
  if (orders.error) console.error("[dashboard] customer orders:", orders.error);

  const profileOf = new Map((profiles.data ?? []).map((p) => [p.id, p]));
  const ordersOf = new Map<string, NonNullable<typeof orders.data>>();
  for (const o of orders.data ?? []) {
    if (!o.user_id) continue;
    const list = ordersOf.get(o.user_id);
    if (list) list.push(o);
    else ordersOf.set(o.user_id, [o]);
  }
  // The same sum as the order card's, not the stored total.
  const paid = (o: { subtotal: number; discount_total: number; delivery_fee: number }) =>
    Math.max(o.subtotal - o.discount_total, 0) + o.delivery_fee;

  return rows.map((r) => {
    const profile = profileOf.get(r.id);
    const mine = ordersOf.get(r.id) ?? [];
    return {
      id: r.id,
      name: r.name?.trim() || null,
      phone: r.phone?.trim() || null,
      phone2: profile?.phone2?.trim() || null,
      provinceCode: r.province_code,
      joined: profile?.created_at.slice(0, 10) ?? null,
      status: r.status ?? (mine[0]?.status as OrderStatus | undefined) ?? null,
      orders: Number(r.orders ?? 0) || mine.length,
      spent: mine.reduce((s, o) => s + paid(o), 0),
      customOrders: mine.filter((o) => o.is_custom).length,
      address: mine.find((o) => o.address_line?.trim())?.address_line?.trim() ?? null,
      recent: mine.slice(0, RECENT_ORDERS).map((o) => ({
        code: o.code,
        date: o.created_at.slice(0, 10),
        status: o.status as OrderStatus,
        total: paid(o),
        custom: o.is_custom,
      })),
    };
  });
}

/**
 * Customers whose name or number contains what was typed, newest accounts first.
 * Its own query: admin_customers() lists, it doesn't look anyone up.
 */
async function findCustomers(search: string, offset: number, limit: number): Promise<CustomersPage> {
  // Commas, brackets and wildcards are syntax in the filter below.
  const term = search.replace(/[%_,()"'\\*:]/g, " ").trim();
  if (!term) return { customers: [], hasMore: false };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("profiles")
    .select("id, full_name, phone, default_province_code")
    .or(["full_name", "phone", "phone2"].map((c) => `${c}.ilike.%${term}%`).join(","))
    .order("created_at", { ascending: false })
    .range(offset, offset + limit);
  if (error || !data) {
    console.error("[dashboard] customer search:", error);
    return { customers: [], hasMore: false };
  }
  // No status or count here: withDetails() takes them from the orders it reads.
  const rows = data.slice(0, limit).map((p) => ({
    id: p.id,
    name: p.full_name,
    phone: p.phone,
    province_code: p.default_province_code,
    status: null,
    orders: 0,
  }));
  return { customers: await withDetails(rows), hasMore: data.length > limit };
}

/**
 * A page of customers, via admin_customers(): one row per registered account
 * (profiles), named and located from the profile itself — never from an
 * order's address — with all of that account's orders folded together. Guest
 * checkouts (no account) never appear here — their orders are untouched and
 * still counted everywhere else (Orders tab, KPIs). Fetches `limit + 1` rows
 * to detect `hasMore`.
 *
 * Every field except `id` is read as nullable — someone who has signed up but
 * not ordered yet has no phone/province/status to show.
 */
export async function getCustomers(offset = 0, limit = 30, search = ""): Promise<CustomersPage> {
  if (search.trim()) return findCustomers(search, offset, limit);
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("admin_customers", {
    p_limit: limit + 1,
    p_offset: offset,
  });
  if (error || !data) {
    console.error("[dashboard] customers:", error);
    return { customers: [], hasMore: false };
  }
  const rows = data as unknown as AdminCustomerRow[];
  const hasMore = rows.length > limit;
  return { customers: await withDetails(rows.slice(0, limit)), hasMore };
}

/**
 * Every catalogue photo that has a print master, as `photo URL → master URL`.
 *
 * Admin-only, and read here rather than taken off the shared product list
 * because that list is the PUBLIC catalogue: it is stripped of print masters so
 * the storefront doesn't ship ~31KB of URLs to shoppers who can never see the
 * files (see getProducts()). The orders board resolves a line's master through
 * this map instead.
 *
 * Keyed by photo URL because that is what the board already holds — the
 * resolved per-line picture from orderItemImage(), which is the package design
 * the customer actually picked, not the package cover. A storage URL carries a
 * UUID or timestamp, so it is unique across the whole catalogue and needs no
 * product id alongside it.
 *
 * Only pairs that EXIST are returned, so the payload is proportional to the
 * print files the shop has really uploaded, not to the size of the catalogue.
 * Inactive products are included: an order placed last week for something since
 * withdrawn still has to be produced.
 */
export async function getPrintMasters(): Promise<Record<string, string>> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("products")
    .select("images, print_images")
    .filter("print_images", "neq", "{}")
    .eq("is_deleted", false);

  if (error || !data) {
    // Absent column → docs/product-print-images.sql hasn't been run, which is
    // "no masters anywhere". An empty map is a complete answer, and the orders
    // board renders exactly as it did before the feature. Both codes, because
    // PostgREST answers an unknown column differently depending on whether it
    // reached Postgres — see isMissingPrintImages() in lib/actions/products.ts.
    if (error && error.code !== "42703" && error.code !== "PGRST204") {
      console.error("[dashboard] printMasters:", error);
    }
    return {};
  }

  const masters: Record<string, string> = {};
  for (const row of data as unknown as { images: string[] | null; print_images: string[] | null }[]) {
    const images = row.images ?? [];
    const prints = row.print_images ?? [];
    // Index-aligned by construction — see Product.printImages. A short or gappy
    // `print_images` simply has no master at that index.
    images.forEach((photo, i) => {
      const master = prints[i];
      if (photo && master) masters[photo] = master;
    });
  }
  return masters;
}
