"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isValidPhone, sanitizePhoneInput } from "@/lib/contact";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin, getCurrentUser } from "@/lib/auth/dal";
import { ensureDeviceId } from "@/lib/device-id";
import {
  couponLimitBlock,
  recordCouponRedemption,
  releaseCouponRedemption,
} from "@/lib/coupon-guard";
import { isArtworkUrl, toCurrentMediaUrl } from "@/lib/media";
import { getAllOrders, type OrdersPage } from "@/lib/data/orders";
import { mapOrder, type OrderRowWithItems } from "@/lib/data/mappers";
import { TAGS } from "@/lib/data/tags";
import { revalidateCatalog } from "@/lib/cache";
import {
  sendOrderTelegramNotification,
  sendOrderCancelledTelegramNotification,
} from "@/lib/telegram";
import { announceOrders } from "@/lib/push/send";
import { translate } from "@/lib/i18n";
import { DISC_LIMITS, parseSpec, requestSummary, splitSpecialItems } from "@/lib/special";
import type { OrderStatusDb } from "@/lib/supabase/types";
import type { Order } from "@/lib/products";

/**
 * The authoritative money breakdown for an order. Uses the admin client so it
 * resolves even for a guest order (whose rows a plain RLS read can't see), and
 * lets the Telegram alert show the true grand total (products − discount +
 * delivery) rather than a product-only figure.
 */
function calculateGrandTotal(
  subtotal: number,
  discountTotal: number,
  deliveryFee: number,
): number {
  return Math.max(subtotal - discountTotal, 0) + deliveryFee;
}

async function getOrderMoney(code: string): Promise<{
  subtotal: number;
  discountTotal: number;
  deliveryFee: number;
  /** The code the DATABASE recorded against the order — see placeOrderAction. */
  couponCode: string | null;
} | null> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("orders")
      .select("subtotal, discount_total, delivery_fee, coupon_code")
      .eq("code", code)
      .maybeSingle();
    if (!data) return null;
    return {
      subtotal: data.subtotal ?? 0,
      discountTotal: data.discount_total ?? 0,
      deliveryFee: data.delivery_fee ?? 0,
      couponCode: data.coupon_code ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * An order's special requests in words, one line each, for the shop's alert.
 * Read back from the order rather than rebuilt from the request, so it says what
 * was recorded.
 * Never fatal: an alert without them is still an alert.
 */
async function getSpecialLines(code: string): Promise<string[]> {
  try {
    const { data } = await createAdminClient()
      .from("orders")
      .select("order_items(name_ar_snapshot, waterproof, custom_spec, note)")
      .eq("code", code)
      .maybeSingle<{
        order_items: { name_ar_snapshot: string; waterproof: boolean; custom_spec: unknown; note: string | null }[];
      }>();
    const t = (k: Parameters<typeof translate>[0]) => translate(k, "ar");
    const { requests } = splitSpecialItems(
      (data?.order_items ?? []).map((i) => ({
        spec: parseSpec(i.custom_spec) ?? undefined,
        nameAr: i.name_ar_snapshot,
        nameEn: i.name_ar_snapshot,
        lineTotal: 0,
        waterproof: i.waterproof,
        note: i.note ?? undefined,
      })),
    );
    return requests.map((r) => {
      // A disc is made from words alone, so its note is part of what to make.
      const note = r.kind === "disc" ? r.note?.replace(/\s+/g, " ").slice(0, 200) : undefined;
      return [
        `${r.nameAr}: ${requestSummary(r, t)}`,
        ...(r.waterproof ? [t("badge.waterproof")] : []),
        ...(note ? [note] : []),
      ].join(" · ");
    });
  } catch {
    return [];
  }
}

/**
 * Pieces on an order about to be cancelled, for the alert. Every line's `qty`
 * where there are lines (it is already "designs" on a classic custom request
 * and "sheets" on a sticker one), else the artwork: the oldest custom orders
 * were stored without lines.
 */
function orderedPieces(snap: {
  custom_images: string[] | null;
  order_items: { qty: number }[] | null;
}): number {
  const qty = (snap.order_items ?? []).reduce((sum, i) => sum + (i.qty ?? 0), 0);
  return qty || (snap.custom_images?.length ?? 0);
}

/**
 * The SAME phone rule the checkout form enforces, imported rather than
 * rewritten. It was duplicated here as `IRAQ_PHONE_RE.test(v.replace(/\D/g,""))`,
 * which is not the same test: `\D` strips Arabic-Indic digits (٠-٩) instead of
 * folding them, so a number the form accepted could be rejected here as
 * `invalid_input` — a generic "try again" for a number the shopper can see is
 * correct. One helper, one answer, on both sides.
 */
function isIraqiMobile(value: string): boolean {
  return isValidPhone(value);
}

/**
 * Store ONE form of a number: `07XXXXXXXXX`, ASCII, no punctuation. The cart
 * input already folds `+964…`, `00964…` and Arabic-Indic digits into it, so
 * this is normally a no-op — but it is what makes that true for every path
 * into the database, including a prefilled profile number that never passed
 * through the input. Everything downstream matches on the stored string:
 * cancel_order_guest(), the coupon ledger, and the dropped-checkout lookup
 * below all compare phone numbers literally.
 */
function normalizePhone(value: string): string {
  return sanitizePhoneInput(value);
}

/** Minimum designs in a custom STICKER order — mirrors the request modal. */
const MIN_STICKER_IMAGES = 10;

/** Pieces per line. Mirrors `least(99, qty)` inside place_order(). */
const MAX_LINE_QTY = 99;

/**
 * Ceiling on a hand-set price, matching the `manual_total` check constraint in
 * docs/admin-manual-pricing.sql. Both exist to keep a fat-fingered number from
 * overflowing the `int` columns the order totals are summed into.
 */
const MAX_MANUAL_PRICE = 100_000_000;

/* ------------------------------ Place order ---------------------------- */

/**
 * A special order (lib/special.ts): the admin's product, the customer's
 * designs. No price anywhere in it — place_order() prices it from
 * special_products, and refuses counts or sizes the product doesn't allow.
 */
const specialDesignSchema = z.object({
  url: z.string().url().max(500).transform(toCurrentMediaUrl),
  copies: z.number().int().min(1).max(100),
  size: z.enum(["large", "small"]).optional(),
});
/** A disc medal, ordered by name; the pictures only explain. It goes to
 *  place_order() as the request's one design. */
const discSchema = z.object({
  title: z.string().trim().min(1).max(DISC_LIMITS.title),
  device: z.string().trim().max(DISC_LIMITS.device),
  pictures: z
    .array(z.string().url().max(500).transform(toCurrentMediaUrl).refine(isArtworkUrl, "invalid_image_url"))
    .max(DISC_LIMITS.pictures),
  copies: z.number().int().min(1).max(100),
  size: z.enum(["large", "small"]).optional(),
});
const specialSchema = z
  .object({
    specialId: z.string().uuid(),
    waterproof: z.boolean().optional().default(false),
    note: z.string().trim().max(1000).optional().default(""),
    sheets: z
      .array(
        z.object({
          size: z.enum(["large", "small"]),
          designs: z.array(specialDesignSchema).min(1).max(30),
        }),
      )
      .max(20)
      .optional(),
    designs: z.array(specialDesignSchema).max(100).optional(),
    disc: discSchema.optional(),
    /** admin-only; place_order re-checks is_admin() before honouring it */
    manualTotal: z.number().int().min(0).max(MAX_MANUAL_PRICE).nullish(),
  })
  .refine((s) => (s.sheets?.length ?? 0) > 0 || (s.designs?.length ?? 0) > 0 || !!s.disc, "no_designs");

const placeOrderSchema = z
  .object({
    customerName: z.string().trim().min(2).max(80),
    // An Iraqi mobile in local form (07XXXXXXXXX) — literally the same rule the
    // checkout form runs, so a crafted request can't store a junk number and an
    // honest one can never be refused for a formatting difference.
    customerPhone: z
      .string()
      .trim()
      .max(25)
      .refine((v) => isIraqiMobile(v), "invalid_phone")
      .transform(normalizePhone),
    // Optional backup number; blank is fine, but a value must be a real one.
    customerPhone2: z
      .string()
      .trim()
      .max(25)
      .nullable()
      .optional()
      .refine((v) => !v || isIraqiMobile(v), "invalid_phone2")
      .transform((v) => (v ? normalizePhone(v) : v)),
    // Province and a full address are required at checkout; the note is not.
    provinceCode: z.string().trim().min(1),
    addressLine: z.string().trim().min(3).max(200),
    notes: z.string().trim().max(500).nullable().optional(),
    couponCode: z.string().trim().max(40).nullable().optional(),
    /**
     * The discount the cart showed on screen when Order was pressed. Never
     * trusted for pricing — place_order() alone decides what is charged — it
     * exists only so the two can be COMPARED once the order exists. See the
     * mismatch check after the RPC.
     */
    quotedDiscount: z.number().int().min(0).max(100_000_000).nullable().optional(),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          itemId: z.string().uuid().nullable().optional(),
          // Clamped, never rejected. place_order() itself does
          // `greatest(1, least(99, qty))`, so a basket of 150 is an order for
          // 99 as far as the database is concerned — rejecting it here instead
          // turned that into `invalid_input`, i.e. a generic "try again" the
          // shopper had no way to read. Match the database and let the order
          // through. The cart caps the stepper at the same ceiling, so the
          // number on screen is the number that gets placed.
          qty: z.coerce
            .number()
            .int()
            .catch(1)
            .transform((n) => Math.min(Math.max(n, 1), MAX_LINE_QTY)),
          waterproof: z.boolean().optional().default(false),
          size: z.enum(["large", "small"]).optional(),
          // Rehosted, not rejected — see toCurrentMediaUrl. A cart filled
          // before the move to R2 still names files on a bucket that is now
          // empty, and the shopper has no way to know that.
          customImageUrl: z
            .string()
            .url()
            .max(500)
            .nullable()
            .optional()
            .transform((v) => (v ? toCurrentMediaUrl(v) : v)),
          note: z.string().max(200).nullable().optional(),
        }),
      )
      .max(200)
      .optional()
      .default([]),
    // Custom design requests queued in the cart — folded into THIS order so a
    // mixed basket stays a single order (each carries its own uploaded artwork).
    customs: z
      .array(
        z
          .object({
            type: z.enum(["brooch", "sticker", "poster"]),
            waterproof: z.boolean().optional().default(false),
            description: z.string().trim().max(1000).optional().default(""),
            images: z
              .array(z.string().url().max(500).transform(toCurrentMediaUrl))
              .min(1)
              .max(100),
            // An exact price for the whole request, set by an admin. Accepted
            // here but NOT trusted here: place_order re-checks is_admin() and
            // raises `forbidden_manual_price` for anyone else, so this schema
            // only has to keep the value in range for an `int` column.
            manualTotal: z
              .number()
              .int()
              .min(0)
              .max(MAX_MANUAL_PRICE)
              .nullable()
              .optional(),
          })
          // Sticker runs are cut by the sheet, so they start at 10 designs.
          // Enforced here too — the modal blocks it, but a crafted request
          // must not be able to slip a 1-sticker order through.
          .refine(
            (c) =>
              c.type !== "sticker" || c.images.length >= MIN_STICKER_IMAGES,
            {
              message: "sticker_minimum",
              path: ["images"],
            },
          ),
      )
      .max(50)
      .optional()
      .default([]),
    // Admin-only manual lines: off-catalogue work described in free text and
    // priced by hand. Same note as above — the authority is place_order's
    // is_admin() check, which raises `forbidden_manual_order` otherwise.
    manuals: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(120),
          description: z.string().trim().max(1000).optional().default(""),
          price: z.number().int().min(0).max(MAX_MANUAL_PRICE),
        }),
      )
      .max(20)
      .optional()
      .default([]),
    specials: z.array(specialSchema).max(20).optional().default([]),
  })
  // A basket must contain at least one product, custom request or manual line.
  .refine(
    (v) =>
      v.items.length > 0 ||
      v.customs.length > 0 ||
      v.manuals.length > 0 ||
      v.specials.length > 0,
    {
      message: "no_items",
      path: ["items"],
    },
  );

export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

/**
 * Why place_order() refused a code it was handed. Mirrors the `raise exception
 * 'coupon_*'` names in docs/coupon-discount-base.sql, which are the app's
 * contract with the database: a code that reaches checkout is applied or
 * refused with one of these — never silently left off the order.
 */
export type CouponRefusal =
  | "not_found"
  | "not_started"
  | "expired"
  | "not_targeted"
  | "min_subtotal";

export type PlaceOrderResult =
  | {
      ok: true;
      code: string;
      total: number;
      /**
       * A hand-set price was asked for and the database quietly priced the
       * request the usual way instead, because docs/admin-manual-pricing.sql
       * hasn't been run. The order EXISTS and is fine — it is just billed at
       * the automatic price. Only ever true on the admin path, and surfaced so
       * an admin fixes the total rather than discovering it on the invoice.
       */
      manualPriceIgnored?: boolean;
    }
  | {
      ok: false;
      error: string;
      /**
       * Set only with `error: "unavailable"` — the product id, or the design's
       * uuid, that the catalogue no longer offers. The cart removes the line
       * carrying it so the retry succeeds.
       */
      unavailableId?: string;
      /**
       * Set only with `error: "coupon_invalid"` — the database refused the code
       * the cart had shown as applied. The cart removes it and says why.
       */
      couponReason?: CouponRefusal;
    };

/**
 * Did the order actually record the hand-set prices it was sent?
 *
 * Unknown JSON keys are ignored by a Postgres function, so a `manual_total`
 * sent to a pre-migration place_order is dropped without complaint — the one
 * way this feature could mislead rather than fail. This confirms it landed by
 * looking for the column on the rows just written: a missing column is
 * PostgREST's 42703, which is precisely "the migration hasn't run".
 *
 * Only called when a manual price was requested, so an ordinary checkout never
 * pays for this round trip. Any other failure answers "applied" — refusing to
 * cry wolf about an order that is very likely correct.
 */
async function manualPricesLanded(code: string): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("code, order_items(manual_total)")
      .eq("code", code)
      .maybeSingle<{ order_items: { manual_total: number | null }[] | null }>();
    if (error) return !isMissingColumnError(error);
    return (data?.order_items ?? []).some((i) => i.manual_total != null);
  } catch {
    return true;
  }
}

function isMissingColumnError(error: {
  code?: string;
  message?: string;
}): boolean {
  return error.code === "42703" || /manual_total/i.test(error.message ?? "");
}

export async function placeOrderAction(
  input: PlaceOrderInput,
): Promise<PlaceOrderResult> {
  const parsed = placeOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const v = parsed.data;

  // Both admin-only extras ride inside the existing `p_customs` array rather
  // than a new RPC argument. That keeps place_order's signature — and therefore
  // its grants, and every ordinary customer checkout — completely untouched by
  // this feature. A manual line is just a custom entry of type 'manual'.
  const customPayload = [
    ...v.customs.map((c) => ({
      type: c.type,
      waterproof: c.waterproof,
      description: c.description || null,
      images: c.images,
      // Omitted entirely when unset, so a normal request is byte-for-byte the
      // payload it has always been.
      ...(c.manualTotal != null ? { manual_total: c.manualTotal } : {}),
    })),
    // Special orders ride in the same array, so place_order's signature — and
    // every ordinary checkout — stays exactly as it was. Only a database that
    // has run docs/special-orders.sql can hold a special product, so this
    // type never reaches a place_order that doesn't know it.
    ...v.specials.map((s) => ({
      type: "special" as const,
      special_id: s.specialId,
      waterproof: s.waterproof,
      description: s.note || null,
      ...(s.sheets?.length ? { sheets: s.sheets } : { designs: s.disc ? [s.disc] : (s.designs ?? []) }),
      ...(s.manualTotal != null ? { manual_total: s.manualTotal } : {}),
    })),
    ...v.manuals.map((m) => ({
      type: "manual" as const,
      title: m.title,
      description: m.description || null,
      manual_total: m.price,
      // A manual line has no artwork. Sent as an empty array rather than
      // omitted only to keep every entry in this array the same shape.
      //
      // A pre-migration place_order rejects the unknown type outright with
      // `invalid_type`, which is the behaviour we want: the line fails loudly
      // instead of being dropped from a basket that then charges less.
      images: [] as string[],
    })),
  ];
  const wantsManualPrice =
    v.manuals.length > 0 ||
    v.customs.some((c) => c.manualTotal != null) ||
    v.specials.some((s) => s.manualTotal != null);

  // Who this checkout counts as, for the coupon ledger: the account if there is
  // one, this browser either way, and the number being ordered under — the last
  // is the only key a customer can't shed by clearing their browser.
  const [deviceId, currentUser] = await Promise.all([
    ensureDeviceId(),
    getCurrentUser(),
  ]);
  const couponIdentity = {
    deviceId,
    userId: currentUser?.id ?? null,
    phone: v.customerPhone,
  };

  // The cart already checked this, but only against the device — the phone
  // arrives here. Refuse rather than quietly charging full price: the customer
  // is expecting the discount they can see on the screen in front of them.
  if (v.couponCode) {
    const block = await couponLimitBlock(v.couponCode, couponIdentity);
    if (block === "per_user_limit") return { ok: false, error: "coupon_used" };
    if (block) return { ok: false, error: "coupon_exhausted" };
  }

  // Cookie client → the RPC (SECURITY DEFINER) sees auth.uid() and attaches the
  // order to the signed-in user; guests get a null user_id.
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("place_order", {
    p_customer_name: v.customerName,
    p_customer_phone: v.customerPhone,
    p_province_code: v.provinceCode ?? null,
    p_address_line: v.addressLine ?? null,
    p_notes: v.notes ?? null,
    p_coupon_code: v.couponCode ?? null,
    p_items: v.items.map((i) => ({
      product_id: i.productId,
      item_id: i.itemId ?? null,
      qty: i.qty,
      waterproof: i.waterproof,
      // Ignored by a place_order() that doesn't know it, and by this one on a
      // product sold in one size.
      ...(i.size ? { size: i.size } : {}),
      custom_image_url: i.customImageUrl ?? null,
      note: i.note ?? null,
    })),
    // Only send p_customs when the cart actually has custom requests or manual
    // lines. A products-only checkout then calls the 7-arg signature, which
    // works against BOTH the old and the merged place_order — so deploying this
    // before the merge SQL runs can never break a normal order.
    ...(customPayload.length > 0 ? { p_customs: customPayload } : {}),
    // Same reasoning: only send the backup number when there IS one, so a
    // deploy that lands before the migration can't break an ordinary checkout.
    ...(v.customerPhone2 ? { p_customer_phone2: v.customerPhone2 } : {}),
  });

  if (error) {
    console.error("[placeOrder]", error);
    // place_order raises `out_of_stock:<name>` when a design ran out between
    // the cart being filled and the order landing. That's an ordinary race, not
    // a fault, so it gets its own code for the checkout to explain — the raw
    // Postgres string would be shown to the shopper otherwise.
    if (/coupon_per_user_limit/.test(error.message))
      return { ok: false, error: "coupon_used" };
    // place_order() found the code wanting — expired, under its minimum, aimed
    // at someone else, or gone. It used to DROP the code in that case and place
    // the order at full price with nothing said, which is how customers who had
    // just watched the cart take 15% off were billed the whole amount (see
    // docs/coupon-discount-base.sql). Now the database refuses instead, and the
    // cart is told which condition failed so it can remove the code, explain,
    // and let the shopper order again at a price they have actually seen.
    const refused = /coupon_(not_found|not_started|expired|not_targeted|min_subtotal)/.exec(
      error.message,
    );
    if (refused) {
      return {
        ok: false,
        error: "coupon_invalid",
        couponReason: refused[1] as CouponRefusal,
      };
    }
    if (/coupon_usage_limit/.test(error.message))
      return { ok: false, error: "coupon_exhausted" };
    if (
      /coupon/i.test(error.message) &&
      /(limit|used|exhaust|redeem)/i.test(error.message)
    )
      return { ok: false, error: "coupon_used" };
    if (/out_of_stock/.test(error.message))
      return { ok: false, error: "out_of_stock" };
    // The catalogue moved under a basket that had been sitting in localStorage.
    // place_order() looks every line up with `is_active and not is_deleted`, so
    // a product (or one design of a package) the admin has since hidden raises
    // `invalid_product <id>` / `invalid_item <uuid>`. That used to fall through
    // to the raw Postgres string and surface as the generic "try again", which
    // the shopper could do nothing about: a vanished product renders as NOTHING
    // in the cart, so there was no line to see, let alone remove.
    //
    // The offending id travels back with the error so the cart can drop exactly
    // that line and let the order through on the next press — without waiting
    // for the 5-minute catalogue cache to notice, and without guessing.
    const gone = /invalid_(product|item)\s+(\S+)/.exec(error.message);
    if (gone) {
      return { ok: false, error: "unavailable", unavailableId: gone[2] };
    }
    // The admin retired (or hid) a special product between the cart and the
    // checkout. Same treatment as a vanished catalogue product: its id goes
    // back so the cart can drop exactly that line and say why.
    const goneSpecial = /special_unavailable:?(\S*)/.exec(error.message);
    if (goneSpecial) {
      return { ok: false, error: "special_unavailable", unavailableId: goneSpecial[1] };
    }
    // A sheet or a size outside what the product allows. The modal prevents
    // these, so it takes an old cart or a tampered request to get here.
    if (/special_(sheets|size|sheet_count|copies|designs)/.test(error.message)) {
      return { ok: false, error: "special_invalid" };
    }
    // A non-admin session reached the admin-only pricing path. Distinct from a
    // generic failure because the fix is specific: sign in as an admin, or drop
    // the hand-priced line.
    if (
      /forbidden_manual|manual_price_required|invalid_manual_total/.test(
        error.message,
      )
    ) {
      return { ok: false, error: "manual_forbidden" };
    }
    // Only a MANUAL LINE can draw `invalid_type` — it is the one entry whose
    // type a pre-migration place_order doesn't recognise. Scoped to that case
    // rather than to manual pricing generally, so a genuinely malformed custom
    // request never gets reported as a missing migration.
    if (v.manuals.length > 0 && /invalid_type/.test(error.message)) {
      return { ok: false, error: "manual_unsupported" };
    }
    return { ok: false, error: error.message };
  }

  const result = data as { code: string; total: number };

  // The alert must show the amount the customer actually pays: products (after
  // discount) PLUS delivery. Read the authoritative breakdown with the admin
  // client (RLS would hide a *guest* order from a plain read) and fall back to
  // the RPC total if that read is unavailable.
  const [money, specials] = await Promise.all([
    getOrderMoney(result.code),
    v.specials.length > 0 ? getSpecialLines(result.code) : [],
  ]);
  const grandTotal = money
    ? calculateGrandTotal(
        money.subtotal,
        money.discountTotal,
        money.deliveryFee,
      )
    : result.total;

  // Spend the code — but only on the database's own word that this order took
  // it. place_order() applies the BEST single money discount, so a cart offer
  // can beat the coupon and leave it unused; burning a customer's one-time code
  // for a discount they never got would be worse than not counting it at all.
  if (
    v.couponCode &&
    money?.couponCode?.toUpperCase() === v.couponCode.trim().toUpperCase() &&
    money.discountTotal > 0
  ) {
    await recordCouponRedemption(v.couponCode, couponIdentity, result.code);
  }

  // THE REGRESSION ALARM.
  //
  // The cart quotes a discount from preview_coupon(); place_order() decides the
  // one actually charged. Nothing ever compared them, which is how a coupon
  // being applied to only part of the basket ran for weeks across 14 orders
  // before a customer noticed (see docs/coupon-discount-base.sql). Any future
  // drift between the two — a change to either function, a new offer kind, a
  // discount base that stops matching the cart — now announces itself on the
  // very first order it affects, in the alert the shop already reads.
  //
  // Deliberately NOT a failure: the order is placed and valid either way, and
  // refusing it would turn a pricing discrepancy into a lost sale. The shop is
  // told, and settles it with the customer.
  const chargedDiscount = money?.discountTotal ?? null;
  const discountMismatch =
    v.quotedDiscount != null &&
    chargedDiscount != null &&
    v.quotedDiscount !== chargedDiscount;
  if (discountMismatch) {
    console.error(
      `[placeOrder] DISCOUNT MISMATCH on ${result.code}: cart quoted ${v.quotedDiscount}, database applied ${chargedDiscount}`,
    );
  }

  // Alert the store's Telegram bot. Fully non-fatal: sendOrderTelegramNotification
  // never throws, so a Telegram outage can never fail an already-successful
  // order. Still awaited (not fire-and-forget) — Netlify Functions can freeze
  // the function the instant this action's response is sent, which would
  // silently kill an un-awaited call before the request ever reaches Telegram.
  await sendOrderTelegramNotification({
    code: result.code,
    customerName: v.customerName,
    customerPhone: v.customerPhone,
    customerPhone2: v.customerPhone2 ?? null,
    provinceCode: v.provinceCode ?? null,
    addressLine: v.addressLine ?? null,
    notes: v.notes ?? null,
    total: grandTotal,
    subtotal: money?.subtotal,
    discountTotal: money?.discountTotal,
    deliveryFee: money?.deliveryFee ?? 0,
    quotedDiscount: discountMismatch ? v.quotedDiscount! : undefined,
    quotedCoupon: discountMismatch ? (v.couponCode ?? null) : undefined,
    specials,
    itemCount:
      v.items.reduce((sum, i) => sum + i.qty, 0) +
      v.customs.reduce((sum, c) => sum + c.images.length, 0) +
      // One piece per manual line — it is a single job, however it is described.
      v.manuals.length +
      // Sheets for stickers, pieces for the rest.
      v.specials.reduce(
        (sum, s) =>
          sum + (s.sheets?.length || (s.disc ? [s.disc] : (s.designs ?? [])).reduce((n, d) => n + d.copies, 0)),
        0,
      ),
  });

  // Only on the admin path, and only after the order is safely placed: confirm
  // the hand-set prices were actually stored (see manualPricesLanded).
  const manualPriceIgnored = wantsManualPrice
    ? !(await manualPricesLanded(result.code))
    : false;

  revalidateTag(TAGS.sales, "max");
  revalidatePath("/orders");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  return {
    ok: true,
    code: result.code,
    total: result.total,
    manualPriceIgnored,
  };
}

/* ------------------------ Did that order land? -------------------------- */

const recentOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  customerPhone: z
    .string()
    .trim()
    .max(25)
    .refine(isIraqiMobile)
    .transform(normalizePhone),
  provinceCode: z.string().trim().min(1),
  addressLine: z.string().trim().min(3).max(200),
  /** When the browser pressed Order. Clamped below — never trusted as given. */
  startedAt: z.number().int().positive().optional(),
});

/** The furthest back a lost response could plausibly have come from. */
const RECENT_ORDER_WINDOW_MS = 15 * 60 * 1000;

/**
 * Slack on the browser's clock. Phones drift, and a floor set slightly in the
 * future would hide the very order we are looking for.
 */
const CLOCK_SKEW_MS = 2 * 60 * 1000;

/**
 * The question a dropped checkout leaves behind: did it go through?
 *
 * On unstable mobile data a Server Action POST can reach the server, place the
 * order, and lose the RESPONSE on the way back. The client sees a thrown action
 * and used to tell the shopper "no order was created" — which it cannot know,
 * and which is wrong precisely when it matters: they order again and the shop
 * ships twice.
 *
 * So ask. An order that landed in the last few minutes for this exact contact
 * tuple is the one that just dropped.
 *
 * WHY THE WHOLE TUPLE, and not just the phone: this answers over an unauthenticated
 * action, so the match has to be something only the person who filled the form
 * in knows. Name, number, province AND street address together are that; a
 * phone number alone would let anyone fish for whether a number had ordered.
 * The service-role client is used because a GUEST order has no user_id for RLS
 * to match on — the tuple is the authorisation here, so it is checked in full.
 */
export async function findRecentOrderAction(input: {
  customerName: string;
  customerPhone: string;
  provinceCode: string;
  addressLine: string;
  startedAt?: number;
}): Promise<
  | { found: true; code: string }
  /**
   * `checked` separates "we looked, and nothing is there" from "we could not
   * look". Only the first justifies telling the shopper no order was created;
   * the second means the connection is still down, which is exactly when a
   * confident denial would cause the duplicate this whole path exists to
   * prevent.
   */
  | { found: false; checked: boolean }
> {
  const parsed = recentOrderSchema.safeParse(input);
  if (!parsed.success) return { found: false, checked: false };
  const v = parsed.data;

  // Only orders created after this attempt began. Without it, a repeat buyer
  // who ordered twice inside the window would be shown the code of the FIRST
  // order and have the second basket cleared from under them. Clamped into the
  // window either way, so a wrong browser clock can only narrow the search.
  const floor = Math.min(
    Math.max(
      (v.startedAt ?? 0) - CLOCK_SKEW_MS,
      Date.now() - RECENT_ORDER_WINDOW_MS,
    ),
    Date.now(),
  );

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("orders")
      .select("code, created_at")
      .eq("customer_phone", v.customerPhone)
      .eq("customer_name", v.customerName)
      .eq("province_code", v.provinceCode)
      .eq("address_line", v.addressLine)
      .gte("created_at", new Date(floor).toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    if (error || !data) return { found: false, checked: false };
    if (data.length === 0) return { found: false, checked: true };
    return { found: true, code: data[0].code };
  } catch {
    return { found: false, checked: false };
  }
}

/* --------------------------- Custom requests ---------------------------- */

const customRequestSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  customerPhone: z.string().trim().min(6).max(20),
  // Province and full address are strictly required at checkout.
  provinceCode: z.string().trim().min(1),
  addressLine: z.string().trim().min(3).max(200),
  type: z.enum(["brooch", "sticker", "poster"]),
  waterproof: z.boolean().optional().default(false),
  description: z.string().trim().max(1000).optional().default(""),
  // WebP artwork already uploaded to the public custom-artwork bucket; the
  // RPC re-validates the prefix and recomputes the price server-side. Pulled
  // onto the current media host first — see toCurrentMediaUrl.
  images: z
    .array(z.string().url().max(500).transform(toCurrentMediaUrl))
    .min(1)
    .max(100),
});

export type CustomRequestInput = z.input<typeof customRequestSchema>;

export async function placeCustomRequestAction(
  input: CustomRequestInput,
): Promise<PlaceOrderResult> {
  const parsed = customRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const v = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("place_custom_request", {
    p_customer_name: v.customerName,
    p_customer_phone: v.customerPhone,
    p_province_code: v.provinceCode ?? null,
    p_address_line: v.addressLine ?? null,
    p_type: v.type,
    p_waterproof: v.waterproof,
    p_description: v.description || null,
    p_images: v.images,
  });

  if (error) {
    console.error("[customRequest]", error);
    return { ok: false, error: error.message };
  }

  const result = data as { code: string; total: number };

  // Same authoritative read as a normal checkout, so the alert can itemise
  // products / discount / delivery instead of only a bare total. The RPC's own
  // total stays authoritative here: a custom request is priced server-side, so
  // the breakdown is only shown when it reconciles with that total — otherwise
  // the alert falls back to the total alone rather than risk understating it.
  const money = await getOrderMoney(result.code);
  const itemised =
    money != null &&
    calculateGrandTotal(
      money.subtotal,
      money.discountTotal,
      money.deliveryFee,
    ) === result.total
      ? money
      : null;

  await sendOrderTelegramNotification({
    code: result.code,
    customerName: v.customerName,
    customerPhone: v.customerPhone,
    provinceCode: v.provinceCode ?? null,
    addressLine: v.addressLine ?? null,
    notes: v.description || null,
    total: result.total,
    subtotal: itemised?.subtotal,
    discountTotal: itemised?.discountTotal,
    deliveryFee: itemised?.deliveryFee,
    itemCount: v.images.length,
  });

  revalidateTag(TAGS.sales, "max");
  revalidatePath("/orders");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  return { ok: true, code: result.code, total: result.total };
}

/* --------------------------- Track order (guest) ----------------------- */

const trackOrderSchema = z.object({
  code: z.string().trim().min(3).max(40),
  phone: z.string().trim().min(4).max(25),
});

export type TrackOrderResult = { ok: true; order: Order } | { ok: false };

/**
 * Guest order lookup. The track_order() RPC (SECURITY DEFINER) returns the
 * order ONLY when the code AND the phone match, so a guessable code alone can
 * never surface someone else's order. Authenticated users never need this —
 * their history loads automatically from getUserOrders().
 */
export async function trackOrderAction(input: {
  code: string;
  phone: string;
}): Promise<TrackOrderResult> {
  const parsed = trackOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("track_order", {
    p_code: parsed.data.code,
    p_phone: parsed.data.phone,
  });
  if (error || !data) return { ok: false };

  return { ok: true, order: mapOrder(data as unknown as OrderRowWithItems) };
}

/* --------------------------- Update status (admin) --------------------- */

const STATUSES: OrderStatusDb[] = [
  "review",
  "accepted",
  "preparing",
  "shipped",
  "delivered",
];

/**
 * Did this write fail because the database has never heard of the status?
 *
 * `preparing` is added to the enum by docs/order-status-preparing.sql, and DDL
 * is run by hand here — so this deploy can reach production first. Postgres
 * answers an unknown enum label with 22P02 ("invalid input value for enum"),
 * which would otherwise surface on the board as a bare error string. Caught so
 * the admin is told the one thing that fixes it.
 *
 * Matched on the code AND the text, because PostgREST does not always preserve
 * the SQLSTATE through the REST layer.
 */
function isUnknownStatusError(error: {
  code?: string;
  message?: string;
}): boolean {
  return (
    error.code === "22P02" ||
    /invalid input value for enum\s+(public\.)?order_status/i.test(
      error.message ?? "",
    )
  );
}

/**
 * Whether an order at this status is holding real pieces off the shelf.
 *
 * Stock moves when the admin ACCEPTS, not when the order is placed. An order
 * sitting in review is a request, and a shop full of unreviewed requests
 * shouldn't read as sold out; accepting is the moment the shop commits to
 * filling it. Everything past accepted is still committed, so it stays taken.
 */
function consumesStock(status: OrderStatusDb): boolean {
  return status !== "review";
}

/**
 * Take the order's pieces off the shelf, or put them back.
 *
 * Idempotent by way of `orders.stock_applied`: the RPC claims that flag with a
 * conditional update and only moves stock if the claim succeeded, so accepting
 * twice, a double-click, or a retry can never take the stock twice — and
 * bouncing accepted → review → accepted lands back where it started.
 *
 * Returns an error string to abort on, or null to carry on. A database without
 * the migration yet reports the function as missing, which is not a failure:
 * statuses keep moving exactly as they did before, stock just isn't tracked.
 */
async function moveOrderStock(
  code: string,
  apply: boolean,
): Promise<string | null> {
  const admin = createAdminClient();
  const { error } = await admin.rpc("admin_set_order_stock", {
    p_code: code,
    p_apply: apply,
  });
  if (!error) return null;

  // Migration not applied yet — degrade to the old behaviour rather than
  // blocking the admin from working their orders board.
  if (
    error.code === "42883" ||
    /admin_set_order_stock|stock_applied/i.test(error.message)
  ) {
    console.warn(
      "[moveOrderStock] stock RPC missing — run docs/per-item-stock.sql",
    );
    return null;
  }
  if (/out_of_stock/i.test(error.message)) return "out_of_stock";
  console.error("[moveOrderStock]", error);
  return error.message;
}

export async function updateOrderStatusAction(
  code: string,
  status: OrderStatusDb,
): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  if (!STATUSES.includes(status)) return { ok: false, error: "invalid_status" };

  const supabase = await createSupabaseServerClient();
  // Take the stock BEFORE marking the order accepted, so an order that can't
  // actually be filled never gets a status saying it will be. Releasing runs
  // after the write instead — putting pieces back can't fail for lack of them.
  const [stockErr, { data: was }] = await Promise.all([
    consumesStock(status) ? moveOrderStock(code, true) : null,
    supabase.from("orders").select("status").eq("code", code).maybeSingle(),
  ]);
  if (stockErr) return { ok: false, error: stockErr };

  const { error } = await supabase
    .from("orders")
    // Nothing in the database moves updated_at, and the customer's bell says
    // when their order moved on.
    .update({ status, updated_at: new Date().toISOString() })
    .eq("code", code);
  if (error) {
    // The status never landed, so the pieces claimed a moment ago must not be
    // left held against an order that did not move.
    if (consumesStock(status)) await moveOrderStock(code, false);
    if (isUnknownStatusError(error)) {
      return { ok: false, error: "status_unsupported" };
    }
    return { ok: false, error: error.message };
  }

  if (!consumesStock(status)) await moveOrderStock(code, false);

  // Then the customer's phone, once the admin has their answer. Only a step
  // forward: going back is the admin putting something right, not news.
  if (was && STATUSES.indexOf(status) > STATUSES.indexOf(was.status)) {
    after(() => announceOrders([code], admin.id));
  }

  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard");
  revalidateTag(TAGS.sales, "max");
  revalidatePath("/orders");
  // Stock may just have moved, and the catalogue is what shows stock — the
  // storefront's cards and design pickers, the overview's stock KPIs, all read
  // the cached product list. Without this they kept the pre-acceptance counts
  // for up to five minutes: a design that had just sold out stayed buyable,
  // and the "out of stock" tile stayed put, while the inventory list (which
  // reads live) had already moved. The same admin looking at both saw stock
  // that had changed in one place and not the other.
  await revalidateCatalog();
  return { ok: true };
}

/** Next page of the admin orders board (infinite scroll). */
export async function loadMoreOrdersAction(
  offset: number,
): Promise<OrdersPage> {
  await requireAdmin();
  return getAllOrders(offset);
}

/* --------------------------- Cancel (customer) ------------------------- */

/**
 * Let a signed-in buyer cancel their OWN order while it's still in review
 * (not yet accepted). The cancel_order() RPC is SECURITY DEFINER and enforces
 * both ownership (user_id = auth.uid()) and the review-only rule server-side,
 * then removes the order from `orders` (items cascade; an AFTER DELETE
 * trigger archives it into cancelled_orders). Returns false if the
 * order can't be cancelled (wrong owner, already accepted, or gone).
 */
export async function cancelOrderAction(
  code: string,
): Promise<{ ok: boolean; error?: string }> {
  const trimmed = code.trim();
  if (!trimmed) return { ok: false, error: "invalid_input" };

  const supabase = await createSupabaseServerClient();

  // Snapshot the order BEFORE cancel_order() removes it, so the
  // cancellation alert can carry the full details. RLS scopes this read to the
  // buyer's own order, matching what cancel_order() enforces.
  const { data: snap } = await supabase
    .from("orders")
    .select(
      "code, customer_name, customer_phone, customer_phone2, province_code, address_line, notes, subtotal, discount_total, delivery_fee, is_custom, custom_images, order_items(qty)",
    )
    .eq("code", trimmed)
    .maybeSingle<{
      code: string;
      customer_name: string;
      customer_phone: string;
      customer_phone2: string | null;
      province_code: string | null;
      address_line: string | null;
      notes: string | null;
      subtotal: number;
      discount_total: number;
      delivery_fee: number;
      is_custom: boolean | null;
      custom_images: string[] | null;
      order_items: { qty: number }[] | null;
    }>();

  const { data, error } = await supabase.rpc("cancel_order", {
    p_code: trimmed,
  });
  if (error) {
    console.error("[cancelOrder]", error);
    return { ok: false, error: error.message };
  }
  if (data !== true) return { ok: false, error: "cannot_cancel" };

  // The order is gone, so the use it spent on a discount code goes back with
  // it — a one-per-customer code must not be left burnt on an order that no
  // longer exists.
  await releaseCouponRedemption(trimmed);

  // Alert the store's bot that a customer cancelled (non-fatal — see place_order).
  if (snap) {
    const itemCount = orderedPieces(snap);
    const deliveryFee = snap.delivery_fee ?? 0;
    const subtotal = snap.subtotal ?? 0;
    const discountTotal = snap.discount_total ?? 0;
    await sendOrderCancelledTelegramNotification({
      code: snap.code,
      customerName: snap.customer_name,
      customerPhone: snap.customer_phone,
      customerPhone2: snap.customer_phone2 ?? null,
      provinceCode: snap.province_code ?? null,
      addressLine: snap.address_line ?? null,
      notes: snap.notes ?? null,
      total: calculateGrandTotal(subtotal, discountTotal, deliveryFee),
      subtotal,
      discountTotal,
      deliveryFee,
      itemCount,
    });
  }

  revalidateTag(TAGS.sales, "max");
  revalidatePath("/orders");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  return { ok: true };
}

/**
 * Guest cancellation: a guest who tracked their order (code + phone) can cancel
 * it while it's still in review. cancel_order_guest() (SECURITY DEFINER) re-checks
 * the phone AND the review-only rule, removes the order (archived by trigger),
 * and returns a
 * snapshot — so we fire the SAME Telegram cancellation alert as the authed path.
 */
export async function cancelGuestOrderAction(input: {
  code: string;
  phone: string;
}): Promise<{ ok: boolean; error?: string }> {
  const parsed = trackOrderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("cancel_order_guest", {
    p_code: parsed.data.code,
    p_phone: parsed.data.phone,
  });
  if (error) {
    console.error("[cancelGuestOrder]", error);
    return { ok: false, error: error.message };
  }

  const res = data as {
    cancelled: boolean;
    reason?: string;
    order?: {
      code: string;
      customer_name: string;
      customer_phone: string;
      customer_phone2: string | null;
      province_code: string | null;
      address_line: string | null;
      notes: string | null;
      subtotal?: number;
      discount_total?: number;
      delivery_fee?: number;
      total: number;
      is_custom: boolean;
      custom_images: string[] | null;
      item_qty: number;
    };
  } | null;

  if (!res || !res.cancelled) {
    return {
      ok: false,
      error: res?.reason === "cannot_cancel" ? "cannot_cancel" : "not_found",
    };
  }

  const o = res.order;

  // Same as the signed-in path: the cancelled order releases its coupon use.
  // Prefer the code the RPC echoed back — the customer typed theirs, and it is
  // the stored spelling that the ledger is keyed on.
  await releaseCouponRedemption(o?.code ?? parsed.data.code);

  if (o) {
    const itemCount = orderedPieces({
      custom_images: o.custom_images,
      order_items: [{ qty: Number(o.item_qty ?? 0) }],
    });
    const deliveryFee = o.delivery_fee ?? 0;
    const subtotal = o.subtotal ?? null;
    const discountTotal = o.discount_total ?? null;
    // Prefer the breakdown (products − discount + delivery); fall back to the
    // stored total if the RPC predates the extra snapshot fields.
    const total =
      subtotal != null && discountTotal != null
        ? calculateGrandTotal(subtotal, discountTotal, deliveryFee)
        : o.total;
    await sendOrderCancelledTelegramNotification({
      code: o.code,
      customerName: o.customer_name,
      customerPhone: o.customer_phone,
      provinceCode: o.province_code ?? null,
      addressLine: o.address_line ?? null,
      notes: o.notes ?? null,
      total,
      subtotal: subtotal ?? undefined,
      discountTotal: discountTotal ?? undefined,
      deliveryFee,
      itemCount,
    });
  }

  revalidateTag(TAGS.sales, "max");
  revalidatePath("/orders");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  return { ok: true };
}

/**
 * Admin cancellation — the same procedure the buyer gets, but allowed at ANY
 * status (a customer can only cancel while the order is still in review).
 * Soft-deletes the order from `orders`, so items and the full row remain
 * recoverable while every normal list stops showing it.
 *
 * The row is NOT destroyed: an AFTER DELETE trigger copies it (and its items)
 * into cancelled_orders / cancelled_order_items, so the record survives in the
 * database while being invisible to the app. See archive-cancelled-orders.sql.
 *
 * Runs through the service-role client (gated by requireAdmin above it) so the
 * delete works regardless of how the orders RLS policies are scoped.
 */
export async function cancelOrderAdminAction(code: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  await requireAdmin();
  const trimmed = code.trim();
  if (!trimmed) return { ok: false, error: "invalid_input" };

  const admin = createAdminClient();

  // Snapshot before deleting so the alert can carry the full order.
  const { data: snap } = await admin
    .from("orders")
    .select(
      "code, customer_name, customer_phone, customer_phone2, province_code, address_line, notes, subtotal, discount_total, delivery_fee, is_custom, custom_images, order_items(qty)",
    )
    .eq("code", trimmed)
    .maybeSingle<{
      code: string;
      customer_name: string;
      customer_phone: string;
      customer_phone2: string | null;
      province_code: string | null;
      address_line: string | null;
      notes: string | null;
      subtotal: number;
      discount_total: number;
      delivery_fee: number;
      is_custom: boolean | null;
      custom_images: string[] | null;
      order_items: { qty: number }[] | null;
    }>();

  // Put the pieces back BEFORE the row goes: deleting an order cascades its
  // order_items, and those lines are the only record of what to give back.
  // This is the one cancel path that can reach an accepted order — a customer
  // may only cancel while still in review, where nothing was ever taken.
  // A no-op when the order never got past review, thanks to `stock_applied`.
  await moveOrderStock(trimmed, false);

  const { error } = await admin
    .from("orders")
    .update({ is_deleted: true })
    .eq("code", trimmed)
    .eq("is_deleted", false);
  if (error) {
    console.error("[cancelOrderAdmin]", error);
    // The order is still live and its stock has just been handed back — take
    // it again so the shelf matches the order that still exists.
    await moveOrderStock(trimmed, true);
    return { ok: false, error: error.message };
  }

  // The store cancelled it, not the customer — all the more reason to hand the
  // discount code back rather than leave them holding a spent one.
  await releaseCouponRedemption(trimmed);

  // The pieces went back on the shelf above; make the storefront and the
  // stock KPIs see them (see updateOrderStatusAction).
  await revalidateCatalog();

  if (snap) {
    const itemCount = orderedPieces(snap);
    const deliveryFee = snap.delivery_fee ?? 0;
    await sendOrderCancelledTelegramNotification({
      code: snap.code,
      customerName: snap.customer_name,
      customerPhone: snap.customer_phone,
      customerPhone2: snap.customer_phone2 ?? null,
      provinceCode: snap.province_code ?? null,
      addressLine: snap.address_line ?? null,
      notes: snap.notes ?? null,
      total: calculateGrandTotal(
        snap.subtotal ?? 0,
        snap.discount_total ?? 0,
        deliveryFee,
      ),
      subtotal: snap.subtotal ?? 0,
      discountTotal: snap.discount_total ?? 0,
      deliveryFee,
      itemCount,
    });
  }

  revalidateTag(TAGS.sales, "max");
  revalidatePath("/orders");
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/orders");
  return { ok: true };
}

/**
 * Bulk status move for the order-cards grid. Each entry carries its own target
 * status (computed client-side as next/previous step per card), validated here.
 *
 * The customers' phones are told separately (announceOrdersAction), a few orders
 * at a time: this one call already makes two requests an order, and a Worker may
 * only make so many.
 */
export async function updateManyOrderStatusesAction(
  updates: { code: string; status: OrderStatusDb }[],
): Promise<{
  ok: boolean;
  failed: string[];
  /**
   * Why they failed, when every one of them failed for the same nameable
   * reason. A bulk move that bounces off a status the database doesn't know
   * yet is otherwise indistinguishable from the cards simply refusing to move.
   */
  reason?: "status_unsupported" | "out_of_stock";
}> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const failed: string[] = [];
  let unsupported = false;
  let outOfStock = false;

  for (const u of updates.slice(0, 100)) {
    if (!STATUSES.includes(u.status)) {
      failed.push(u.code);
      continue;
    }
    // Same order as the single-order path: claim the stock first when moving
    // into a committed status, so a card that can't be filled is reported as
    // failed instead of quietly being marked accepted.
    if (consumesStock(u.status)) {
      const stockErr = await moveOrderStock(u.code, true);
      if (stockErr) {
        if (stockErr === "out_of_stock") outOfStock = true;
        failed.push(u.code);
        continue;
      }
    }
    const { error } = await supabase
      .from("orders")
      .update({ status: u.status, updated_at: new Date().toISOString() })
      .eq("code", u.code);
    if (error) {
      failed.push(u.code);
      if (isUnknownStatusError(error)) unsupported = true;
      // The status didn't move, so don't leave its pieces held.
      if (consumesStock(u.status)) await moveOrderStock(u.code, false);
      continue;
    }
    if (!consumesStock(u.status)) await moveOrderStock(u.code, false);
  }

  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard");
  revalidateTag(TAGS.sales, "max");
  revalidatePath("/orders");
  // Same as the single-order path: the batch may have moved stock.
  await revalidateCatalog();
  return {
    ok: failed.length === 0,
    failed,
    // The missing enum is reported first: it stops every card in the batch,
    // where a stock shortage only stops the ones actually short.
    reason: unsupported
      ? "status_unsupported"
      : outOfStock
        ? "out_of_stock"
        : undefined,
  };
}
