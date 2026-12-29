import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { isMissingTable } from "@/lib/data/special";
import { translate, type DictKey, type Lang } from "@/lib/i18n";
import type { OrderStatus } from "@/lib/products";
import { makeSigner, seal, type DeviceKeys, type Signer } from "./crypto";
import { pushUrl } from "./hosts";

/**
 * Notifications on the phones that asked for them (table push_subscriptions,
 * docs/00-RUN-THIS.sql). The bell is still where everything is kept; this is
 * only what brings someone back to it. Until the table exists, nothing is sent
 * and nobody is asked.
 */

export interface Device extends DeviceKeys {
  endpoint: string;
  lang: string;
}
const DEVICE_COLUMNS = "endpoint, p256dh, auth, lang";

/** What public/sw.js is given to show. */
export interface PushMessage {
  title: string;
  body: string;
  /** a path in the shop */
  url: string;
  /** a newer one with the same tag replaces it on the phone */
  tag: string;
  lang: Lang;
  /** worth waking the phone for */
  urgent?: boolean;
}

/** A phone that is off gets it when it is back, up to this much later. */
const KEEP_SECONDS = 3 * 24 * 60 * 60;

let signer: Promise<Signer> | null = null;
function getSigner(): Promise<Signer> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return Promise.reject(new Error("SUPABASE_SERVICE_ROLE_KEY is not set"));
  signer ??= makeSigner(secret).catch((e) => {
    signer = null;
    throw e;
  });
  return signer;
}

let tableReady = false;
/** The key a browser signs up with; null while there is nowhere to keep it. */
export async function getPushKey(): Promise<string | null> {
  if (!tableReady) {
    const { error } = await createAdminClient().from("push_subscriptions").select("order_codes").limit(0);
    if (error) {
      if (!isMissingTable(error)) console.error("[push] table check failed:", error);
      return null;
    }
    tableReady = true;
  }
  return (await getSigner()).publicKey;
}

/**
 * - gone: the browser dropped this address, and it will never work again
 * - refused: its push service won't take this, however often it is sent
 * - unreachable: no answer, or trouble at its end. The next one may well arrive
 */
type Outcome = "sent" | "gone" | "refused" | "unreachable";

export async function deliver(device: Device, { urgent, ...message }: PushMessage): Promise<Outcome> {
  const url = pushUrl(device.endpoint);
  if (!url) return "gone";
  // While a phone is off, only the latest word on each order waits for it.
  const topic = /^[\w-]{1,32}$/.test(message.tag) ? { Topic: message.tag } : undefined;
  try {
    const res = await fetch(url, {
      method: "POST",
      // It is checked above; wherever it points on to is not.
      redirect: "manual",
      headers: {
        Authorization: await (await getSigner()).authorize(url.origin),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        TTL: String(KEEP_SECONDS),
        Urgency: urgent ? "high" : "normal",
        ...topic,
      },
      body: await seal(device, JSON.stringify(message)),
      signal: AbortSignal.timeout(8000),
    });
    // Read to the end even when there is nothing in it: a Worker holds the
    // connection open until then, and may only have a few.
    const reason = (await res.text()).slice(0, 200);
    if (res.ok) return "sent";
    if (res.status === 404 || res.status === 410) return "gone";
    // The host only: the rest of the address is what lets anyone reach a phone.
    console.error("[push] refused by", url.host, res.status, reason);
    return res.status === 429 || res.status >= 500 ? "unreachable" : "refused";
  } catch (e) {
    console.error("[push] could not reach", url.host, e);
    return "unreachable";
  }
}

/** Addresses go in the query string, which has a limit: the rest are found out
 *  again the next time they fail. */
async function forget(endpoints: string[]) {
  let room = 6000;
  const some = endpoints.filter((e) => (room -= encodeURIComponent(e).length + 3) > 0);
  if (some.length === 0) return;
  const { error } = await createAdminClient().from("push_subscriptions").delete().in("endpoint", some);
  if (error) console.error("[push] could not drop dead addresses:", error);
}

async function sendAll(jobs: { device: Device; message: PushMessage }[]): Promise<{ sent: number; failed: number }> {
  const outcomes = await Promise.all(jobs.map((j) => deliver(j.device, j.message)));
  await forget([...new Set(jobs.filter((_, i) => outcomes[i] === "gone").map((j) => j.device.endpoint))]);
  const count = (...some: Outcome[]) => outcomes.filter((x) => some.includes(x)).length;
  return { sent: count("sent"), failed: count("refused", "unreachable") };
}

const langOf = (d: Device): Lang => (d.lang === "en" ? "en" : "ar");

/** The first one, sent as soon as someone says yes: proof that it works. */
export function helloMessage(lang: Lang): PushMessage {
  return {
    title: translate("push.hello.title", lang),
    body: translate("push.hello.body", lang),
    url: "/",
    tag: "hello",
    lang,
    urgent: true,
  };
}

/* ----------------------------------- orders ---------------------------------- */

type Moved = Exclude<OrderStatus, "review">;
const ORDER_WORDS: Record<Moved, { title: DictKey; body: DictKey }> = {
  accepted: { title: "push.accepted.title", body: "push.accepted.body" },
  preparing: { title: "push.preparing.title", body: "push.preparing.body" },
  shipped: { title: "push.shipped.title", body: "push.shipped.body" },
  delivered: { title: "push.delivered.title", body: "push.delivered.body" },
};

/** The most orders one call speaks for: a Worker may only make so many requests. */
export const ORDERS_PER_CALL = 10;

/**
 * Tell whoever placed these orders where they have got to: every phone of the
 * account, and for a guest the phone it was placed on. `by` is the admin who
 * moved them, whose own account holds the orders they typed in for others.
 */
export async function announceOrders(codes: string[], by: string): Promise<void> {
  const admin = createAdminClient();
  const { data: orders, error } = await admin
    .from("orders")
    .select("code, status, user_id")
    .in("code", codes.slice(0, ORDERS_PER_CALL))
    .eq("is_deleted", false)
    .neq("status", "review");
  if (error) return console.error("[push] orders not read:", error);
  if (orders.length === 0) return;

  const people = [...new Set(orders.flatMap((o) => (o.user_id && o.user_id !== by ? [o.user_id] : [])))];
  const columns = `${DEVICE_COLUMNS}, user_id, order_codes` as const;
  const [ofAccounts, ofGuests] = await Promise.all([
    people.length > 0 ? admin.from("push_subscriptions").select(columns).in("user_id", people) : null,
    admin.from("push_subscriptions").select(columns).overlaps("order_codes", orders.map((o) => o.code)),
  ]);
  const failed = ofAccounts?.error ?? ofGuests.error;
  if (failed) {
    if (!isMissingTable(failed)) console.error("[push] phones not read:", failed);
    return;
  }

  const devices = new Map([...(ofAccounts?.data ?? []), ...(ofGuests.data ?? [])].map((d) => [d.endpoint, d]));
  await sendAll(
    orders.flatMap((o) => {
      const words = ORDER_WORDS[o.status as Moved];
      if (!words) return [];
      return [...devices.values()]
        .filter((d) => d.order_codes.includes(o.code) || (o.user_id !== by && o.user_id !== null && d.user_id === o.user_id))
        .map((device) => {
          const lang = langOf(device);
          return {
            device,
            message: {
              title: translate(words.title, lang),
              body: translate(words.body, lang).replace("{code}", o.code),
              url: `/orders?code=${encodeURIComponent(o.code)}`,
              tag: `order-${o.code}`,
              lang,
              urgent: true,
            },
          };
        });
    }),
  );
}

/* ---------------------------- a message of the shop's --------------------------- */

const PHONES_PER_CALL = 20;

export interface PushProgress {
  sent: number;
  failed: number;
  /** where to carry on from; null once every phone has been tried */
  next: string | null;
}

/** Send a message already in the bell on to phones, a batch at a time. */
export async function pushNotification(id: string, after: string | null): Promise<PushProgress> {
  const done: PushProgress = { sent: 0, failed: 0, next: null };
  const admin = createAdminClient();
  const { data: m, error } = await admin
    .from("notifications")
    .select("id, user_id, title_ar, title_en, body_ar, body_en, link")
    .eq("id", id)
    .eq("is_deleted", false)
    .maybeSingle();
  if (error) throw new Error(error.message);
  // Taken back while it was going out: the rest never hear of it.
  if (!m) return done;

  let query = admin.from("push_subscriptions").select(DEVICE_COLUMNS).order("endpoint").limit(PHONES_PER_CALL);
  if (m.user_id) query = query.eq("user_id", m.user_id);
  if (after) query = query.gt("endpoint", after);
  const { data: devices, error: unread } = await query;
  if (isMissingTable(unread)) return done;
  if (unread) throw new Error(unread.message);

  const result = await sendAll(
    devices.map((device) => {
      const lang: Lang = langOf(device) === "en" && m.title_en ? "en" : "ar";
      return {
        device,
        message: {
          title: lang === "en" ? m.title_en : m.title_ar,
          body: lang === "en" ? m.body_en || m.body_ar : m.body_ar,
          url: m.link || "/",
          tag: `message-${m.id}`,
          lang,
        },
      };
    }),
  );
  return { ...result, next: devices.length === PHONES_PER_CALL ? devices[devices.length - 1].endpoint : null };
}

/** How many phones and computers would get a message sent to everyone. */
export async function countPhones(): Promise<number | null> {
  const { count, error } = await createAdminClient()
    .from("push_subscriptions")
    .select("endpoint", { count: "exact", head: true });
  if (error) {
    if (!isMissingTable(error)) console.error("[push] count failed:", error);
    return null;
  }
  return count;
}
