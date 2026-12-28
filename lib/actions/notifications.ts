"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getRecipients, NOTIFICATION_COLUMNS, toSent } from "@/lib/data/notifications";
import { isMissingTable } from "@/lib/data/special";
import { announceOrders, pushNotification, type PushProgress } from "@/lib/push/send";
import { toAsciiDigits } from "@/lib/contact";
import {
  NOTIFICATION_BODY_MAX,
  NOTIFICATION_LINK_RE,
  NOTIFICATION_TITLE_MAX,
  type Recipient,
  type SentNotification,
} from "@/lib/notifications";

const failure = (error: { code?: string; message: string }) => ({
  ok: false as const,
  error: isMissingTable(error) ? "migration_missing" : error.message,
});

const sendSchema = z.object({
  /** null = everyone */
  userId: z.string().uuid().nullable(),
  titleAr: z.string().trim().min(1).max(NOTIFICATION_TITLE_MAX),
  titleEn: z.string().trim().max(NOTIFICATION_TITLE_MAX),
  bodyAr: z.string().trim().max(NOTIFICATION_BODY_MAX),
  bodyEn: z.string().trim().max(NOTIFICATION_BODY_MAX),
  link: z.string().trim().max(200).regex(NOTIFICATION_LINK_RE),
});

/** Put a message in one customer's bell, or in everyone's. */
export async function sendNotificationAction(
  input: z.input<typeof sendSchema>,
): Promise<{ ok: true; sent: SentNotification } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const m = parsed.data;

  // The admin's own session, so RLS checks is_admin() a second time.
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("notifications")
    .insert({
      user_id: m.userId,
      title_ar: m.titleAr,
      title_en: m.titleEn,
      body_ar: m.bodyAr,
      body_en: m.bodyEn,
      link: m.link,
    })
    .select(NOTIFICATION_COLUMNS)
    .single();
  if (error) return failure(error);
  const to = m.userId ? ((await getRecipients([m.userId])).get(m.userId) ?? { id: m.userId, name: "", phone: "" }) : null;
  return { ok: true, sent: toSent(data, to) };
}

/**
 * Send a message on to the phones, a batch at a time: the dashboard calls again
 * with `next` until it is null, so no one call grows with the number of phones.
 */
export async function pushNotificationAction(id: string, after: string | null): Promise<PushProgress | null> {
  await requireAdmin();
  const input = z.object({ id: z.string().uuid(), after: z.string().max(1000).nullable() }).safeParse({ id, after });
  if (!input.success) return null;
  try {
    return await pushNotification(input.data.id, input.data.after);
  } catch (e) {
    console.error("[notifications] push failed:", e);
    return null;
  }
}

/** Tell customers' phones about orders just moved on together. */
export async function announceOrdersAction(codes: string[]): Promise<void> {
  const admin = await requireAdmin();
  const input = z.array(z.string().max(40)).max(10).safeParse(codes);
  if (input.success) await announceOrders(input.data, admin.id);
}

/** Take a message back: it leaves every bell it was in. */
export async function recallNotificationAction(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "invalid_input" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("notifications").update({ is_deleted: true }).eq("id", id);
  return error ? failure(error) : { ok: true };
}

/**
 * Accounts by name or phone, for "send to one customer".
 *
 * Looks at what they typed on their orders as well as at their profile, because
 * about half the accounts have no phone of their own saved. An order an admin
 * placed for somebody else is under the admin's account, so those don't count:
 * the message would reach the admin, not the customer.
 */
export async function searchRecipientsAction(query: string): Promise<Recipient[]> {
  await requireAdmin();
  const q = String(query).trim().slice(0, 60);
  if (q.length < 2) return [];

  const digits = toAsciiDigits(q).replace(/[\s+()-]/g, "");
  const byPhone = /^\d{3,}$/.test(digits);
  const pattern = byPhone
    ? // However it was written: 0770…, +964 770…, 770…
      `%${digits.replace(/^(00)?964/, "").replace(/^0/, "")}%`
    : // أحمد and احمد are the same name to the person looking for it. `_` is
      // LIKE's "any one character", and nothing the admin types may be one.
      `%${q.replace(/[%_\\]/g, "").replace(/[اأإآىيةهؤو]/g, "_")}%`;

  const admin = createAdminClient();
  const [profiles, orders] = await Promise.all([
    admin
      .from("profiles")
      .select("id, full_name, phone")
      .ilike(byPhone ? "phone" : "full_name", pattern)
      .limit(8),
    admin
      .from("orders")
      .select("user_id, customer_phone")
      .not("user_id", "is", null)
      .eq("is_deleted", false)
      .ilike(byPhone ? "customer_phone" : "customer_name", pattern)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  if (profiles.error) console.error("[notifications] profile search failed:", profiles.error);
  if (orders.error) console.error("[notifications] order search failed:", orders.error);

  const found = new Map<string, Recipient>();
  for (const p of profiles.data ?? []) {
    found.set(p.id, { id: p.id, name: p.full_name ?? "", phone: p.phone ?? "" });
  }
  const phoneOf = new Map<string, string>();
  for (const o of orders.data ?? []) {
    if (o.user_id && !phoneOf.has(o.user_id)) phoneOf.set(o.user_id, o.customer_phone);
  }
  const others = await getRecipients([...phoneOf.keys()].filter((id) => !found.has(id)));
  for (const { admin: isAdmin, ...person } of others.values()) if (!isAdmin) found.set(person.id, person);
  return [...found.values()]
    .map((p) => ({ ...p, phone: p.phone || (phoneOf.get(p.id) ?? "") }))
    .slice(0, 8);
}
