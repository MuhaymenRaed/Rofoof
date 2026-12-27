import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { OrderStatus } from "@/lib/products";

export interface ProfilePageData {
  phone: string | null;
  phone2: string | null;
  provinceCode: string | null;
  /** YYYY-MM-DD */
  memberSince: string;
  orders: number;
  /** still on their way: anything not delivered yet */
  activeOrders: number;
  latest: { code: string; date: string; status: OrderStatus; total: number } | null;
}

/**
 * What /profile shows about the signed-in customer. Read with their own
 * session, so RLS decides whose row this is.
 *
 * A profile that can't be read throws instead of coming back empty: the page's
 * form saves every field at once, and saving over blanks would erase the
 * customer's phone number.
 */
export async function getProfilePage(userId: string): Promise<ProfilePageData> {
  const supabase = await createSupabaseServerClient();
  const [profile, orders] = await Promise.all([
    supabase
      .from("profiles")
      .select("phone, phone2, default_province_code, created_at")
      .eq("id", userId)
      .single(),
    supabase
      .from("orders")
      .select("code, status, created_at, subtotal, discount_total, delivery_fee", { count: "exact" })
      .eq("user_id", userId)
      .eq("is_deleted", false)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  if (profile.error) throw profile.error;
  if (orders.error) console.error("[profile] orders:", orders.error);

  const rows = orders.data ?? [];
  const last = rows[0];
  return {
    phone: profile.data.phone,
    phone2: profile.data.phone2,
    provinceCode: profile.data.default_province_code,
    memberSince: profile.data.created_at.slice(0, 10),
    orders: orders.count ?? rows.length,
    activeOrders: rows.filter((o) => o.status !== "delivered").length,
    latest: last
      ? {
          code: last.code,
          date: last.created_at.slice(0, 10),
          status: last.status as OrderStatus,
          // The same sum as the order card's, not the stored total.
          total: Math.max(last.subtotal - last.discount_total, 0) + last.delivery_fee,
        }
      : null,
  };
}
