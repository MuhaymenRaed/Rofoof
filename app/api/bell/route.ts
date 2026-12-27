import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingTable } from "@/lib/data/special";
import type { BellFeed, BellMessage, BellOrder } from "@/lib/bell";
import type { OrderStatus } from "@/lib/products";

/**
 * What rings the bell: this customer's orders and the shop's messages.
 *
 * A route handler rather than a server action because the browser runs actions
 * one at a time: a bell checking for news over a slow connection would hold up
 * the "place order" pressed behind it. POST so the phone numbers a guest's
 * orders are looked up with stay in the body, out of URLs and logs.
 */

const DAY = 24 * 60 * 60 * 1000;
const ORDERS_FOR = 30 * DAY;
const MESSAGES_FOR = 60 * DAY;

const bodySchema = z.object({
  // Orders placed on this device without an account (lib/device-orders.ts).
  orders: z
    .array(z.object({ code: z.string().trim().min(3).max(40), phone: z.string().trim().min(4).max(25) }))
    .max(5),
});

interface OrderFields {
  code: string;
  status: string;
  created_at: string;
  updated_at: string;
}

const toBellOrder = (r: OrderFields): BellOrder => ({
  code: r.code,
  status: r.status as OrderStatus,
  createdAt: r.created_at,
  // The two are equal until a status change moves the second one.
  movedAt: r.updated_at !== r.created_at ? r.updated_at : null,
});

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid_input" }, { status: 400 });

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const now = Date.now();

  /** Filtered by hand as well as by RLS: an admin's session may read them all. */
  async function accountOrders(): Promise<BellOrder[]> {
    if (!user) return [];
    const { data, error } = await supabase
      .from("orders")
      .select("code, status, created_at, updated_at")
      .eq("user_id", user.id)
      .eq("is_deleted", false)
      .gte("created_at", new Date(now - ORDERS_FOR).toISOString())
      .order("created_at", { ascending: false })
      .limit(10);
    if (error) throw error;
    return data.map(toBellOrder);
  }

  /** track_order() answers only when the code AND the phone match. */
  async function deviceOrder(o: { code: string; phone: string }): Promise<BellOrder | null> {
    const { data, error } = await supabase.rpc("track_order", { p_code: o.code, p_phone: o.phone });
    if (error) throw error;
    const row = data as unknown as OrderFields | null;
    return row?.code && now - Date.parse(row.created_at) < ORDERS_FOR ? toBellOrder(row) : null;
  }

  async function messages(): Promise<BellMessage[]> {
    const { data, error } = await supabase
      .from("notifications")
      .select("id, created_at, title_ar, title_en, body_ar, body_en, link")
      .eq("is_deleted", false)
      .or(user ? `user_id.is.null,user_id.eq.${user.id}` : "user_id.is.null")
      .gte("created_at", new Date(now - MESSAGES_FOR).toISOString())
      .order("created_at", { ascending: false })
      .limit(20);
    // Before docs/sections-and-notifications.sql has been run there are none.
    if (isMissingTable(error)) return [];
    if (error) throw error;
    return data.map((r) => ({
      id: r.id,
      at: r.created_at,
      titleAr: r.title_ar,
      titleEn: r.title_en,
      bodyAr: r.body_ar,
      bodyEn: r.body_en,
      link: r.link,
    }));
  }

  try {
    const [account, device, sent] = await Promise.all([
      accountOrders(),
      Promise.all(parsed.data.orders.map(deviceOrder)),
      messages(),
    ]);
    const orders = new Map<string, BellOrder>();
    for (const o of [...account, ...device]) if (o) orders.set(o.code, o);
    const feed: BellFeed = {
      orders: [...orders.values()],
      messages: sent,
      now: new Date(now).toISOString(),
    };
    return Response.json(feed, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    // The bell keeps what it has and asks again later.
    console.error("[bell] feed failed:", error);
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
}
