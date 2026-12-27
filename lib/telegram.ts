import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { translate } from "@/lib/i18n";
import { provinceLabelKey } from "@/lib/provinces";

/**
 * Telegram order-alert notifier. Broadcasts every new order (and cancellations)
 * to EVERY person who has started the bot (stored in telegram_subscribers by
 * the webhook), plus any fixed chat IDs in TELEGRAM_CHAT_ID — so it's no longer
 * tied to a single recipient.
 *
 * Never throws — a Telegram outage or misconfiguration must never fail a
 * checkout or a cancellation. Callers still `await` this (not fire-and-forget)
 * because serverless platforms can freeze the function the instant the response
 * is sent. Per-request timeouts keep the added latency bounded.
 */

export interface OrderNotification {
  code: string;
  customerName: string;
  customerPhone: string;
  /** optional backup number captured at checkout */
  customerPhone2?: string | null;
  provinceCode: string | null;
  addressLine?: string | null;
  notes?: string | null;
  /** grand total the customer pays — products (after discount) PLUS delivery */
  total: number;
  /** optional breakdown used to compute the displayed total if available */
  subtotal?: number;
  discountTotal?: number;
  /** delivery fee, shown as its own line when provided */
  deliveryFee?: number;
  itemCount: number;
  /**
   * What a special order asks for, one entry per line ("ستكرات — ورقة كبيرة 1:
   * 24 ستكر"), so whoever reads the alert knows what to make before opening
   * the dashboard. Absent on every other order.
   */
  specials?: string[];
  /**
   * The discount the CART promised, when it disagrees with the one the database
   * actually applied. Set only on a mismatch — see placeOrderAction — so this
   * line is absent from every healthy alert and impossible to miss on a broken
   * one.
   */
  quotedDiscount?: number;
  /**
   * The code the cart sent with that quote, if any. Named in the alert so the
   * admin can see the customer DID enter a code — an order that arrives with
   * no coupon on it otherwise reads as "didn't use one", which is the opposite
   * of what happened.
   */
  quotedCoupon?: string | null;
}

const TELEGRAM_TIMEOUT_MS = 5000;

// Legacy Telegram "Markdown" (not MarkdownV2) only requires escaping these.
function escapeMarkdown(text: string): string {
  return text.replace(/([_*`[])/g, "\\$1");
}

function provinceLabel(provinceCode: string | null): string {
  return provinceCode ? translate(provinceLabelKey(provinceCode), "ar") : "—";
}

function resolvedTotal(order: OrderNotification): number {
  if (order.subtotal != null && order.discountTotal != null) {
    return (
      Math.max(order.subtotal - order.discountTotal, 0) +
      (order.deliveryFee ?? 0)
    );
  }
  return order.total;
}

const money = (amount: number) => `${amount.toLocaleString("en-US")} د.ع`;

/**
 * The money block, itemised the same way the customer's own order card is:
 * products → discount → delivery → grand total. Products and discount only
 * appear when the caller supplied the breakdown (and the discount only when
 * there actually was one), so an alert without it degrades to just the total.
 */
function moneyLines(order: OrderNotification, totalLabel: string): string[] {
  const lines: string[] = [];
  if (order.subtotal != null) {
    lines.push(`🛒 *سعر المنتجات:* ${money(order.subtotal)}`);
  }
  if (order.discountTotal != null && order.discountTotal > 0) {
    lines.push(`🏷️ *الخصم:* -${money(order.discountTotal)}`);
  }
  if (order.deliveryFee != null && order.deliveryFee > 0) {
    lines.push(`🚚 *أجور التوصيل:* ${money(order.deliveryFee)}`);
  }
  lines.push(`💰 *${totalLabel}:* ${money(resolvedTotal(order))}`);
  // The shop quoted one discount and charged another. This is the alarm for the
  // class of bug where place_order() and the cart's preview drift apart: it was
  // a coupon being taken off only part of the basket, and it went unnoticed for
  // weeks because nothing ever compared the two numbers. Now every order does.
  if (order.quotedDiscount != null) {
    const code = order.quotedCoupon?.trim();
    lines.push(
      "",
      "⚠️ *تنبيه: الخصم المسجَّل على الطلب يختلف عمّا شاهده الزبون في السلة*",
      ...(code ? [`   🎟️ الكود الذي أدخله الزبون: \`${escapeMarkdown(code)}\``] : []),
      `   شاهد في السلة: -${money(order.quotedDiscount)}`,
      `   سُجِّل على الطلب: -${money(order.discountTotal ?? 0)}`,
      "   _الطلب صحيح ومؤكَّد، لكن الزبون يتوقع الرقم الذي شاهده — سوِّ الفرق معه._",
    );
  }
  return lines;
}

function formatOrderMessage(order: OrderNotification): string {
  const lines = [
    "🛍️ *طلب جديد على المتجر!*",
    "",
    `📦 *كود الطلب:* \`${order.code}\``,
    `👤 *الزبون:* ${escapeMarkdown(order.customerName)}`,
    `📞 *الهاتف:* ${escapeMarkdown(order.customerPhone)}`,
    ...(order.customerPhone2?.trim()
      ? [`📱 *هاتف احتياطي:* ${escapeMarkdown(order.customerPhone2.trim())}`]
      : []),
    `📍 *المحافظة:* ${escapeMarkdown(provinceLabel(order.provinceCode))}`,
  ];
  if (order.addressLine?.trim()) {
    lines.push(`🏠 *العنوان:* ${escapeMarkdown(order.addressLine.trim())}`);
  }
  if (order.notes?.trim()) {
    lines.push(`📝 *ملاحظات:* ${escapeMarkdown(order.notes.trim())}`);
  }
  lines.push(`🧾 *عدد القطع:* ${order.itemCount}`);
  if (order.specials?.length) {
    lines.push("✨ *طلب خاص:*", ...order.specials.map((s) => `   • ${escapeMarkdown(s)}`));
  }
  lines.push(...moneyLines(order, "المجموع مع التوصيل"));
  return lines.join("\n");
}

function formatCancelMessage(order: OrderNotification): string {
  const lines = [
    "❌ *تم إلغاء طلب من قبل الزبون*",
    "",
    `📦 *كود الطلب:* \`${order.code}\``,
    `👤 *الزبون:* ${escapeMarkdown(order.customerName)}`,
    `📞 *الهاتف:* ${escapeMarkdown(order.customerPhone)}`,
    ...(order.customerPhone2?.trim()
      ? [`📱 *هاتف احتياطي:* ${escapeMarkdown(order.customerPhone2.trim())}`]
      : []),
    `📍 *المحافظة:* ${escapeMarkdown(provinceLabel(order.provinceCode))}`,
  ];
  if (order.addressLine?.trim()) {
    lines.push(`🏠 *العنوان:* ${escapeMarkdown(order.addressLine.trim())}`);
  }
  if (order.notes?.trim()) {
    lines.push(`📝 *ملاحظات:* ${escapeMarkdown(order.notes.trim())}`);
  }
  lines.push(`🧾 *عدد القطع:* ${order.itemCount}`);
  lines.push(
    ...moneyLines(order, "كان المجموع مع التوصيل"),
    "",
    "_تم حذف الطلب من النظام._",
  );
  return lines.join("\n");
}

/** Fixed chat IDs from env — comma/space separated, so it can be one or many. */
function envChatIds(): number[] {
  return (process.env.TELEGRAM_CHAT_ID ?? "")
    .split(/[,\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n !== 0);
}

/** Every active subscriber captured by the bot webhook. Empty on any failure. */
async function subscriberChatIds(): Promise<number[]> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return [];
  try {
    const supabase = createAdminClient();
    const { data, error } = await supabase
      .from("telegram_subscribers")
      .select("chat_id")
      .eq("is_active", true);
    if (error || !data) return [];
    return data.map((r) => r.chat_id);
  } catch {
    return [];
  }
}

/** Mark a chat inactive once the bot is blocked/stopped, so we stop retrying it. */
async function deactivate(chatId: number): Promise<void> {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    const supabase = createAdminClient();
    await supabase
      .from("telegram_subscribers")
      .update({ is_active: false })
      .eq("chat_id", chatId);
  } catch {
    /* non-fatal */
  }
}

async function sendTo(
  token: string,
  chatId: number,
  text: string,
): Promise<void> {
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, parse_mode: "Markdown" }),
        signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
      },
    );
    if (!res.ok) {
      const body = await res.text();
      // Drop dead chats so we stop retrying them: 403 = bot blocked/stopped,
      // 400 "chat not found" = the chat no longer exists.
      const dead =
        res.status === 403 ||
        (res.status === 400 && /chat not found/i.test(body));
      if (dead) await deactivate(chatId);
      else console.error("[telegram] sendMessage failed:", res.status, body);
    }
  } catch (error) {
    console.error("[telegram] sendMessage error:", chatId, error);
  }
}

/** Broadcast one message to every bot subscriber + env chat IDs. Never throws. */
async function broadcast(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.error("[telegram] TELEGRAM_BOT_TOKEN not set — skipping alert");
    return;
  }

  const subs = await subscriberChatIds();
  const recipients = Array.from(new Set([...envChatIds(), ...subs]));

  if (recipients.length === 0) {
    console.error(
      "[telegram] no recipients — set TELEGRAM_CHAT_ID or have someone /start the bot",
    );
    return;
  }

  await Promise.allSettled(recipients.map((id) => sendTo(token, id, text)));
}

/** Broadcast a "new order" alert to every bot subscriber + env chat IDs. */
export async function sendOrderTelegramNotification(
  order: OrderNotification,
): Promise<void> {
  await broadcast(formatOrderMessage(order));
}

/** Broadcast a "customer cancelled" alert with the full order info. */
export async function sendOrderCancelledTelegramNotification(
  order: OrderNotification,
): Promise<void> {
  await broadcast(formatCancelMessage(order));
}
