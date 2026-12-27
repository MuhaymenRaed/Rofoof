import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import type { Recipient, SentNotification } from "@/lib/notifications";
import { isMissingTable } from "./special";

/**
 * The dashboard's side of the bell (docs/sections-and-notifications.sql).
 * Everything here reads past RLS: callers gate with requireAdmin() first.
 */

type Row = Pick<
  Database["public"]["Tables"]["notifications"]["Row"],
  "id" | "created_at" | "user_id" | "title_ar" | "title_en" | "body_ar" | "body_en" | "link"
>;

export const NOTIFICATION_COLUMNS = "id, created_at, user_id, title_ar, title_en, body_ar, body_en, link";

export const toSent = (r: Row, to: Recipient | null): SentNotification => ({
  message: {
    id: r.id,
    at: r.created_at,
    titleAr: r.title_ar,
    titleEn: r.title_en,
    bodyAr: r.body_ar,
    bodyEn: r.body_en,
    link: r.link,
  },
  to,
});

/** Accounts by id. One that has been deleted since is simply absent. */
export async function getRecipients(ids: string[]): Promise<Map<string, Recipient & { admin: boolean }>> {
  if (ids.length === 0) return new Map();
  const { data, error } = await createAdminClient()
    .from("profiles")
    .select("id, full_name, phone, role")
    .in("id", ids);
  if (error) {
    console.error("[notifications] getRecipients failed:", error);
    return new Map();
  }
  return new Map(
    data.map((p) => [p.id, { id: p.id, name: p.full_name ?? "", phone: p.phone ?? "", admin: p.role === "admin" }]),
  );
}

/** What has been sent, newest first. `missing`: the table isn't there yet. */
export async function getSentNotifications(): Promise<{ sent: SentNotification[]; missing: boolean }> {
  const { data, error } = await createAdminClient()
    .from("notifications")
    .select(NOTIFICATION_COLUMNS)
    .eq("is_deleted", false)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    if (!isMissingTable(error)) console.error("[notifications] getSentNotifications failed:", error);
    return { sent: [], missing: isMissingTable(error) };
  }
  const people = await getRecipients([...new Set(data.flatMap((r) => (r.user_id ? [r.user_id] : [])))]);
  return {
    sent: data.map((r) =>
      toSent(r, r.user_id ? (people.get(r.user_id) ?? { id: r.user_id, name: "", phone: "" }) : null),
    ),
    missing: false,
  };
}
