"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/auth/dal";
import { TAGS } from "@/lib/data/tags";
import { toOfferScope } from "@/lib/data/mappers";
import type { OfferKindDb } from "@/lib/supabase/types";
import type { OfferScope } from "@/lib/products";

/** Admin's view of an offer (includes inactive/scheduled ones). */
export interface AdminOffer {
  id: string;
  kind: OfferKindDb;
  titleAr: string;
  titleEn: string;
  productId: string | null;
  scope: OfferScope;
  categoryCode: string | null;
  buyQty: number | null;
  freeQty: number | null;
  minCartTotal: number | null;
  percent: number | null;
  /** cart_percent alternative: a flat IQD amount off */
  fixedAmount: number | null;
  deliveryFee: number | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
}

const base = {
  titleAr: z.string().trim().min(1).max(120),
  titleEn: z.string().trim().min(1).max(120),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
};

/**
 * Who a flash/bundle offer covers. A product id only for "product", a category
 * code only for "category" — the refine below enforces the pairing, mirroring
 * offers_scope_check in docs/offer-scope.sql.
 */
const target = {
  scope: z.enum(["product", "category", "all"]).optional().default("product"),
  productId: z.string().min(1).nullable().optional(),
  categoryCode: z
    .string()
    .trim()
    .min(1)
    .max(60)
    .nullable()
    .optional(),
};

// Mirrors the DB `offers_shape` CHECK — reject malformed offers before the DB does.
const createOfferSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("bundle"),
    ...base,
    ...target,
    buyQty: z.number().int().min(1).max(20),
    freeQty: z.number().int().min(1).max(20),
  }),
  z.object({
    kind: z.literal("flash"),
    ...base,
    ...target,
    percent: z.number().int().min(1).max(90),
    endsAt: z.string().datetime(),
  }),
  // percent OR a flat IQD amount off the cart — exactly one of the two
  z.object({
    kind: z.literal("cart_percent"),
    ...base,
    minCartTotal: z.number().int().min(0).max(100_000_000),
    percent: z.number().int().min(1).max(90).nullable().optional(),
    fixedAmount: z.number().int().min(1).max(10_000_000).nullable().optional(),
  }),
  z.object({
    kind: z.literal("cart_delivery"),
    ...base,
    minCartTotal: z.number().int().min(0).max(100_000_000),
    deliveryFee: z.number().int().min(0).max(100_000),
  }),
]);

export type CreateOfferInput = z.input<typeof createOfferSchema>;

function revalidateOffers() {
  revalidateTag(TAGS.offers, "max");
  revalidatePath("/");
  revalidatePath("/store");
  revalidatePath("/dashboard/offers");
}

export async function createOfferAction(
  input: CreateOfferInput,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = createOfferSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const o = parsed.data;

  // A cart_percent offer must carry either a percent or a fixed amount.
  if (o.kind === "cart_percent" && !o.percent && !o.fixedAmount) {
    return { ok: false, error: "invalid_input" };
  }

  const scoped = o.kind === "flash" || o.kind === "bundle";
  const scope: OfferScope = scoped ? o.scope : "product";
  if (scoped && scope === "product" && !o.productId) return { ok: false, error: "invalid_input" };
  if (scoped && scope === "category" && !o.categoryCode) return { ok: false, error: "invalid_input" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("offers").insert({
    kind: o.kind,
    title_ar: o.titleAr,
    title_en: o.titleEn,
    product_id: scoped && scope === "product" ? (o.productId ?? null) : null,
    // Sent only when they say something. A one-product offer is exactly the
    // row the database took before docs/offer-scope.sql existed, so it keeps
    // saving on a database that hasn't run it yet.
    ...(scope !== "product"
      ? { scope, category_code: scope === "category" ? (scoped ? o.categoryCode : null) : null }
      : {}),
    buy_qty: o.kind === "bundle" ? o.buyQty : null,
    free_qty: o.kind === "bundle" ? o.freeQty : null,
    min_cart_total: "minCartTotal" in o ? o.minCartTotal : null,
    percent: "percent" in o ? (o.percent ?? null) : null,
    fixed_amount: o.kind === "cart_percent" ? (o.fixedAmount ?? null) : null,
    delivery_fee: o.kind === "cart_delivery" ? o.deliveryFee : null,
    starts_at: o.startsAt ?? null,
    ends_at: o.endsAt ?? null,
    active: true,
  });
  if (error) {
    // PGRST204: the write named a column the schema cache doesn't have.
    if (scope !== "product" && (error.code === "PGRST204" || error.code === "42703")) {
      return { ok: false, error: "migration_missing" };
    }
    return { ok: false, error: error.message };
  }

  revalidateOffers();
  return { ok: true };
}

export async function setOfferActiveAction(
  id: string,
  active: boolean,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("offers")
    .update({ active })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidateOffers();
  return { ok: true };
}

export async function deleteOfferAction(
  id: string,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("offers")
    .update({ is_deleted: true, active: false })
    .eq("id", id);
  if (error) return { ok: false, error: error.message };

  revalidateOffers();
  return { ok: true };
}

/* ------------------------------- Coupons -------------------------------- */

export interface AdminCoupon {
  code: string;
  discountType: "percent" | "fixed";
  value: number;
  minSubtotal: number;
  active: boolean;
  usageLimit: number | null;
  usedCount: number;
  perUserLimit: number | null;
  targetUserIds: string[] | null;
  productIds: string[] | null;
  title: string | null;
  startsAt: string | null;
  endsAt: string | null;
}

/** All live coupons (service role — admin-gated by requireAdmin). */
export async function getAdminCoupons(): Promise<AdminCoupon[]> {
  await requireAdmin();
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("coupons")
    .select("*")
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });
  if (error || !data) return [];

  return data.map((c) => ({
    code: c.code,
    discountType: c.discount_type as "percent" | "fixed",
    value: c.value,
    minSubtotal: c.min_subtotal,
    active: c.active,
    usageLimit: c.usage_limit,
    usedCount: c.used_count,
    perUserLimit: c.per_user_limit,
    targetUserIds: c.target_user_ids,
    productIds: c.product_ids,
    title: c.title,
    startsAt: c.starts_at,
    endsAt: c.ends_at,
  }));
}

/** Resolve customer emails → auth user ids so a coupon can target people. */
async function resolveUserIds(emails: string[]): Promise<string[]> {
  const wanted = new Set(
    emails.map((e) => e.trim().toLowerCase()).filter(Boolean),
  );
  if (wanted.size === 0) return [];

  const supabase = createAdminClient();
  const ids: string[] = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error || !data?.users?.length) break;
    for (const u of data.users) {
      if (u.email && wanted.has(u.email.toLowerCase())) ids.push(u.id);
    }
    if (data.users.length < 1000) break;
  }
  return ids;
}

/**
 * The reverse of resolveUserIds: the emails behind a coupon's stored targets,
 * so the edit form can show who it is aimed at instead of an opaque count.
 * Same single pass over the user list; ids that no longer resolve (a deleted
 * account) are simply dropped, which is also what the coupon check does.
 */
async function resolveUserEmails(ids: string[]): Promise<string[]> {
  const wanted = new Set(ids.filter(Boolean));
  if (wanted.size === 0) return [];

  const supabase = createAdminClient();
  const emails: string[] = [];
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 1000,
    });
    if (error || !data?.users?.length) break;
    for (const u of data.users) {
      if (u.email && wanted.has(u.id)) emails.push(u.email);
    }
    if (data.users.length < 1000) break;
  }
  return emails;
}

/**
 * Who a coupon currently targets, in the form the edit form takes back.
 * Fetched on demand rather than with the coupon list: it costs a full pass over
 * the user directory, and almost every coupon targets nobody.
 */
export async function getCouponTargetEmailsAction(
  code: string,
): Promise<{ ok: true; emails: string[] } | { ok: false }> {
  await requireAdmin();
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("coupons")
    .select("target_user_ids")
    .eq("code", code.trim().toUpperCase())
    .maybeSingle<{ target_user_ids: string[] | null }>();
  if (error) return { ok: false };
  return { ok: true, emails: await resolveUserEmails(data?.target_user_ids ?? []) };
}

const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, "letters, digits, dash and underscore only"),
  title: z.string().trim().max(120).optional().default(""),
  discountType: z.enum(["percent", "fixed"]),
  /** percent 1–90, or a flat IQD amount */
  value: z.number().int().min(1).max(10_000_000),
  minSubtotal: z.number().int().min(0).max(100_000_000).optional().default(0),
  usageLimit: z.number().int().min(1).max(1_000_000).nullable().optional(),
  perUserLimit: z.number().int().min(1).max(1000).nullable().optional(),
  /** empty = applies to the whole cart */
  productIds: z
    .array(z.string().trim().min(1).max(60))
    .max(50)
    .optional()
    .default([]),
  /** empty = everyone */
  targetEmails: z
    .array(z.string().trim().email().max(160))
    .max(200)
    .optional()
    .default([]),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
});

export type CreateCouponInput = z.input<typeof createCouponSchema>;

export async function createCouponAction(
  input: CreateCouponInput,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = createCouponSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const c = parsed.data;
  if (c.discountType === "percent" && c.value > 90)
    return { ok: false, error: "invalid_input" };

  const targetUserIds = await resolveUserIds(c.targetEmails);
  // Asked to target specific people but none matched → refuse rather than
  // silently creating a coupon that everyone can use.
  if (c.targetEmails.length > 0 && targetUserIds.length === 0) {
    return { ok: false, error: "no_matching_users" };
  }

  const supabase = createAdminClient();
  // A soft-deleted coupon keeps its code unique. Reuse that row when an admin
  // creates the same code again instead of trying to insert a duplicate.
  const { data: deletedCoupon } = await supabase
    .from("coupons")
    .select("code")
    .eq("code", c.code.toUpperCase())
    .eq("is_deleted", true)
    .maybeSingle();
  if (deletedCoupon) {
    // A deleted coupon represents a retired campaign. Its replacement should
    // start with a clean allowance even though the code keeps the same name.
    // Remove only this code's ledger rows before reactivating it.
    const { error: redemptionError } = await supabase
      .from("coupon_redemptions")
      .delete()
      .eq("coupon_code", c.code.toUpperCase());
    if (redemptionError) return { ok: false, error: redemptionError.message };

    const { error } = await supabase
      .from("coupons")
      .update({
        title: c.title || null,
        discount_type: c.discountType,
        value: c.value,
        min_subtotal: c.minSubtotal,
        usage_limit: c.usageLimit ?? null,
        per_user_limit: c.perUserLimit ?? null,
        product_ids: c.productIds.length > 0 ? c.productIds : null,
        target_user_ids: targetUserIds.length > 0 ? targetUserIds : null,
        starts_at: c.startsAt ?? null,
        ends_at: c.endsAt ?? null,
        active: true,
        is_deleted: false,
        used_count: 0,
      })
      .eq("code", c.code.toUpperCase())
      .eq("is_deleted", true);
    if (error) return { ok: false, error: error.message };
    revalidatePath("/dashboard/offers");
    return { ok: true };
  }

  const { error } = await supabase.from("coupons").insert({
    code: c.code.toUpperCase(),
    title: c.title || null,
    discount_type: c.discountType,
    value: c.value,
    min_subtotal: c.minSubtotal,
    usage_limit: c.usageLimit ?? null,
    per_user_limit: c.perUserLimit ?? null,
    product_ids: c.productIds.length > 0 ? c.productIds : null,
    target_user_ids: targetUserIds.length > 0 ? targetUserIds : null,
    starts_at: c.startsAt ?? null,
    ends_at: c.endsAt ?? null,
    active: true,
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/dashboard/offers");
  return { ok: true };
}

/**
 * Edit a coupon that already exists.
 *
 * Everything about a live code was previously fixed at creation — the only
 * control an admin had was the on/off switch, so fixing a wrong percentage or
 * extending a campaign meant deleting the code and recreating it, which wipes
 * the redemption ledger and hands every customer who had already used it a
 * fresh allowance.
 *
 * So this updates in place and deliberately leaves two things alone:
 *
 *  - `code`, because it is the primary key AND the key the ledger
 *    (coupon_redemptions.coupon_code) and every past order's `coupon_code`
 *    join on. Renaming would orphan all of it. A new name is a new coupon.
 *  - `used_count` and the ledger rows, because an edit continues a campaign
 *    rather than starting one. (Creating a code over a DELETED one does reset
 *    them — see createCouponAction — because that genuinely is a new campaign.)
 *
 * `targetEmails` is sent whole: whatever the form shows is what the coupon ends
 * up targeting, and an empty list means "everyone" — the form is seeded with
 * the current targets (getCouponTargetEmailsAction) so that stays truthful.
 */
const updateCouponSchema = createCouponSchema;

export type UpdateCouponInput = z.input<typeof updateCouponSchema>;

export async function updateCouponAction(
  input: UpdateCouponInput,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = updateCouponSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const c = parsed.data;
  if (c.discountType === "percent" && c.value > 90)
    return { ok: false, error: "invalid_input" };

  const code = c.code.toUpperCase();
  const targetUserIds = await resolveUserIds(c.targetEmails);
  // Same refusal as creation: asked to target specific people, matched none.
  // Saving would quietly widen the coupon to everybody.
  if (c.targetEmails.length > 0 && targetUserIds.length === 0) {
    return { ok: false, error: "no_matching_users" };
  }

  const supabase = createAdminClient();
  // Scoped to a live row, so an edit can never resurrect a deleted campaign by
  // the back door — that path is createCouponAction's, and it resets the ledger.
  const { data, error } = await supabase
    .from("coupons")
    .update({
      title: c.title || null,
      discount_type: c.discountType,
      value: c.value,
      min_subtotal: c.minSubtotal,
      usage_limit: c.usageLimit ?? null,
      per_user_limit: c.perUserLimit ?? null,
      product_ids: c.productIds.length > 0 ? c.productIds : null,
      target_user_ids: targetUserIds.length > 0 ? targetUserIds : null,
      starts_at: c.startsAt ?? null,
      ends_at: c.endsAt ?? null,
    })
    .eq("code", code)
    .eq("is_deleted", false)
    .select("code");
  if (error) return { ok: false, error: error.message };
  if (!data || data.length === 0) return { ok: false, error: "not_found" };

  revalidatePath("/dashboard/offers");
  return { ok: true };
}

export async function setCouponActiveAction(
  code: string,
  active: boolean,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("coupons")
    .update({ active })
    .eq("code", code);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard/offers");
  return { ok: true };
}

export async function deleteCouponAction(
  code: string,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const supabase = createAdminClient();
  const { error } = await supabase
    .from("coupons")
    .update({ is_deleted: true, active: false })
    .eq("code", code);
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard/offers");
  return { ok: true };
}

/* --------------------------- Volume tiers ------------------------------- */

const volumeTiersSchema = z.object({
  tiers: z
    .array(
      z.object({
        minQty: z.number().int().min(1).max(999),
        unitPrice: z.number().int().min(0).max(10_000_000),
      }),
    )
    .min(1)
    .max(12),
});

/**
 * Replace the GLOBAL by-count ladder. It's shared by every volume-priced
 * product (that's what makes the count carry across packages/categories), so
 * editing it from any product modal edits the one ladder.
 */
export async function updateVolumeTiersAction(input: {
  tiers: { minQty: number; unitPrice: number }[];
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = volumeTiersSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  // One row per minQty, ascending — the pricing lookup assumes both.
  const rows = Array.from(
    new Map(parsed.data.tiers.map((t) => [t.minQty, t])).values(),
  )
    .sort((a, b) => a.minQty - b.minQty)
    .map((t) => ({ min_qty: t.minQty, unit_price: t.unitPrice }));

  const supabase = createAdminClient();
  const { error: delErr } = await supabase
    .from("volume_tiers")
    .delete()
    .gte("min_qty", 0);
  if (delErr) return { ok: false, error: delErr.message };
  const { error } = await supabase.from("volume_tiers").insert(rows);
  if (error) return { ok: false, error: error.message };

  revalidateTag(TAGS.settings, "max");
  revalidatePath("/");
  revalidatePath("/store");
  return { ok: true };
}

/* ------------------- Delivery fees & landing-page stats ------------------ */

const deliverySchema = z.object({
  deliveryFeeDefault: z.number().int().min(0).max(1_000_000),
  deliveryFeeKarbala: z.number().int().min(0).max(1_000_000),
  deliveryNoticeActive: z.boolean().optional().default(true),
});

export async function updateDeliveryFeesAction(input: {
  deliveryFeeDefault: number;
  deliveryFeeKarbala: number;
  deliveryNoticeActive?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = deliverySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const supabase = createAdminClient();
  const fees = {
    delivery_fee_default: parsed.data.deliveryFeeDefault,
    delivery_fee_karbala: parsed.data.deliveryFeeKarbala,
  };
  // The banner switch shares this form. It's written in a second statement so a
  // database that hasn't got the column yet still saves the fees rather than
  // rejecting the whole update — the fees are the part that charges money.
  const { error } = await supabase.from("settings").update(fees).eq("id", true);
  if (error) return { ok: false, error: error.message };

  const { error: noticeErr } = await supabase
    .from("settings")
    .update({ delivery_notice_active: parsed.data.deliveryNoticeActive })
    .eq("id", true);
  if (
    noticeErr &&
    noticeErr.code !== "42703" &&
    !/delivery_notice_active/.test(noticeErr.message)
  ) {
    return { ok: false, error: noticeErr.message };
  }

  revalidateTag(TAGS.settings, "max");
  revalidatePath("/");
  revalidatePath("/dashboard/offers");
  return { ok: true };
}

/* ---------------------- Per-province delivery fees ----------------------- */

const provinceFeesSchema = z.object({
  fees: z
    .array(
      z.object({
        /**
         * Province codes are slugs. Constrained here rather than merely
         * length-checked because the delete below interpolates them into a
         * PostgREST `in.(…)` list, where a comma or a bracket would change
         * which rows the filter names.
         */
        code: z
          .string()
          .trim()
          .min(1)
          .max(40)
          .regex(/^[a-z0-9-]+$/),
        fee: z.number().int().min(0).max(1_000_000),
      }),
    )
    .max(64),
});

/**
 * PostgREST's two ways of saying "that table isn't there": Postgres'
 * undefined_table, and the schema-cache miss it answers with before the table
 * has been reloaded into it.
 *
 * Matched on the CODES alone. A message test would also catch errors that
 * merely name the table — a foreign-key violation on a province code that no
 * longer exists, say — and report a real, fixable failure as a missing
 * migration, sending the admin to run SQL that is already applied.
 */
function isMissingTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return error.code === "42P01" || error.code === "PGRST205";
}

/**
 * Replace the whole per-province fee map (admin).
 *
 * Replace-all, like the volume ladder and the category sets: the editor sends
 * every province it has an explicit price for, and a province left out loses its
 * row and falls back through `deliveryFeeFor()` to the Karbala-or-default rule.
 * That is what makes "clear this province" expressible at all — there is no
 * "unset" value for an integer column, and 0 means free delivery.
 *
 * The delete runs first and is scoped to the codes NOT being kept, so a save
 * never leaves the table empty between two statements — a customer checking out
 * in that window would be quoted the default instead of their province's rate.
 *
 * A database without the table is reported as `migration_missing` rather than
 * swallowed: unlike the banner switch this form has nothing else that did save,
 * and an admin who priced eighteen provinces into a void would go on believing
 * those are the rates being charged.
 */
export async function updateProvinceDeliveryFeesAction(input: {
  fees: { code: string; fee: number }[];
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = provinceFeesSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  // Last one wins on a duplicated code, so a malformed payload can't make the
  // upsert fail on its own conflicting rows.
  const byCode = new Map(parsed.data.fees.map((f) => [f.code, f.fee]));
  const keep = [...byCode.keys()];

  const supabase = createAdminClient();

  const del = supabase.from("province_delivery_fees").delete();
  const { error: delErr } = await (keep.length > 0
    ? del.not("province_code", "in", `(${keep.join(",")})`)
    : // No explicit fees at all: every province goes back to the default rule.
      // PostgREST refuses an unfiltered delete, so this is the "matches every
      // row" filter — the column is the NOT NULL primary key. (volume_tiers
      // does the same thing with `.gte("min_qty", 0)`.)
      del.not("province_code", "is", null));
  if (delErr) {
    return { ok: false, error: isMissingTable(delErr) ? "migration_missing" : delErr.message };
  }

  if (keep.length > 0) {
    const { error } = await supabase
      .from("province_delivery_fees")
      .upsert(
        keep.map((code) => ({ province_code: code, fee: byCode.get(code)! })),
        { onConflict: "province_code" },
      );
    if (error) {
      return { ok: false, error: isMissingTable(error) ? "migration_missing" : error.message };
    }
  }

  // Keep the legacy column tracking the Karbala row.
  //
  // `settings.delivery_fee_karbala` is the SECOND step of `deliveryFeeFor()`
  // and of place_order's lookup — what Karbala costs when the fees table has no
  // row for it, which is also what an un-migrated database charges. The editor
  // has no field of its own for it any more (Karbala is an ordinary row in the
  // grid), so writing it here is what stops the two paths drifting apart and
  // quietly reverting the Karbala rate the day its row is cleared.
  const karbala = byCode.get("karbala");
  if (karbala !== undefined) {
    const { error } = await supabase
      .from("settings")
      .update({ delivery_fee_karbala: karbala })
      .eq("id", true);
    // Not fatal: the per-province row is the number that will be charged, and
    // it saved. Reporting a failure here would send the admin back to a form
    // whose actual work is already done.
    if (error) console.warn("[delivery] delivery_fee_karbala not synced:", error.message);
  }

  revalidateTag(TAGS.settings, "max");
  revalidatePath("/");
  revalidatePath("/store");
  revalidatePath("/dashboard/offers");
  return { ok: true };
}

/* ------------------------ Waterproof master switches --------------------- */

const waterproofSchema = z.object({
  products: z.boolean(),
  custom: z.boolean(),
});

/**
 * Turn the waterproof add-on on or off for the catalogue and for custom
 * requests independently — the shop can run out of the laminate for sheets
 * while still offering it on commissions, and vice versa.
 *
 * Tolerates a database without the columns the same way the delivery banner
 * switch does: the error is reported rather than swallowed, because unlike the
 * fees there is nothing else in this form that did save, and an admin who
 * flicked a switch that silently did nothing would go on believing the option
 * is withdrawn while the shop keeps selling it.
 */
export async function updateWaterproofSettingsAction(input: {
  products: boolean;
  custom: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = waterproofSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("settings")
    .update({
      waterproof_products_active: parsed.data.products,
      waterproof_custom_active: parsed.data.custom,
    })
    .eq("id", true);
  if (error) {
    if (
      error.code === "42703" ||
      /waterproof_(products|custom)_active/.test(error.message)
    ) {
      return { ok: false, error: "migration_missing" };
    }
    return { ok: false, error: error.message };
  }

  revalidateTag(TAGS.settings, "max");
  revalidatePath("/");
  revalidatePath("/store");
  revalidatePath("/dashboard/inventory");
  return { ok: true };
}

const statsSchema = z.object({
  statFollowers: z.string().trim().min(1).max(12),
  statProducts: z.string().trim().min(1).max(12),
  statRating: z.string().trim().min(1).max(12),
});

export async function updateLandingStatsAction(input: {
  statFollowers: string;
  statProducts: string;
  statRating: string;
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = statsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("settings")
    .update({
      stat_followers: parsed.data.statFollowers,
      stat_products: parsed.data.statProducts,
      stat_rating: parsed.data.statRating,
    })
    .eq("id", true);
  if (error) return { ok: false, error: error.message };

  revalidateTag(TAGS.settings, "max");
  revalidatePath("/");
  revalidatePath("/dashboard/offers");
  return { ok: true };
}

/* --------------------------- Custom pricing ----------------------------- */

const customPricingSchema = z.object({
  kind: z.enum(["brooch", "sticker", "poster"]),
  unitPrice: z.number().int().min(0).max(10_000_000),
  waterproofExtra: z.number().int().min(0).max(10_000_000),
});

/** Update a custom-request unit price (admin). Used by the dashboard editor. */
export async function updateCustomPricingAction(input: {
  kind: "brooch" | "sticker" | "poster";
  unitPrice: number;
  waterproofExtra: number;
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = customPricingSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const p = parsed.data;

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("custom_pricing")
    .update({ unit_price: p.unitPrice, waterproof_extra: p.waterproofExtra })
    .eq("kind", p.kind);
  if (error) return { ok: false, error: error.message };

  // The storefront modal reads pricing through the settings-tagged cache.
  revalidateTag(TAGS.settings, "max");
  revalidatePath("/dashboard/offers");
  return { ok: true };
}

/** All offers (admin sees every row via RLS, including inactive/deleted-not). */
export async function getAdminOffers(): Promise<AdminOffer[]> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("offers")
    .select("*")
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });
  if (error || !data) return [];

  return data.map((o) => ({
    id: o.id,
    kind: o.kind,
    titleAr: o.title_ar,
    titleEn: o.title_en,
    productId: o.product_id,
    scope: toOfferScope(o.scope),
    categoryCode: o.category_code ?? null,
    buyQty: o.buy_qty,
    freeQty: o.free_qty,
    minCartTotal: o.min_cart_total,
    percent: o.percent,
    fixedAmount: o.fixed_amount,
    deliveryFee: o.delivery_fee,
    startsAt: o.starts_at,
    endsAt: o.ends_at,
    active: o.active,
  }));
}

/* ---------------------------- Bulk switches ------------------------------
 * One tap for "stop everything", because a shop running a hundred per-product
 * offers had no way to end a campaign except a hundred taps.
 *
 * Every bulk stop returns exactly the rows it changed, and the dashboard keeps
 * that list for an Undo. Undo re-activates THAT set and nothing else — not
 * "turn everything on", which would also revive offers and codes the admin had
 * deliberately left off before the stop.
 * ------------------------------------------------------------------------ */

/** PostgREST puts `in.(…)` filters in the URL; keep each request well short of its limit. */
const BULK_CHUNK = 100;

const offerIds = z.array(z.string().trim().min(1).max(64)).max(5000);
const couponCodes = z.array(z.string().trim().min(1).max(60)).max(5000);

function chunks<T>(list: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += BULK_CHUNK) out.push(list.slice(i, i + BULK_CHUNK));
  return out;
}

/** Switch off every live offer. Returns the ids it switched off. */
export async function stopAllOffersAction(): Promise<
  { ok: true; ids: string[] } | { ok: false; error: string }
> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("offers")
    .update({ active: false })
    .eq("active", true)
    .eq("is_deleted", false)
    .select("id");
  if (error) return { ok: false, error: error.message };
  revalidateOffers();
  return { ok: true, ids: (data ?? []).map((r) => r.id) };
}

/** Switch a given set of offers on or off — the Undo for stopAllOffersAction. */
export async function setOffersActiveAction(
  ids: string[],
  active: boolean,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = offerIds.safeParse(ids);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  if (parsed.data.length === 0) return { ok: true };

  const supabase = await createSupabaseServerClient();
  for (const part of chunks(parsed.data)) {
    const { error } = await supabase
      .from("offers")
      .update({ active })
      .in("id", part)
      .eq("is_deleted", false);
    if (error) return { ok: false, error: error.message };
  }
  revalidateOffers();
  return { ok: true };
}

/**
 * Remove every offer whose end date has passed. Soft delete, like the single
 * delete: the rows stay for the orders that reference their titles.
 */
export async function clearEndedOffersAction(): Promise<
  { ok: true; count: number } | { ok: false; error: string }
> {
  await requireAdmin();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("offers")
    .update({ is_deleted: true, active: false })
    .eq("is_deleted", false)
    .lte("ends_at", new Date().toISOString())
    .select("id");
  if (error) return { ok: false, error: error.message };
  revalidateOffers();
  return { ok: true, count: data?.length ?? 0 };
}

/** Switch off every live discount code. Returns the codes it switched off. */
export async function stopAllCouponsAction(): Promise<
  { ok: true; codes: string[] } | { ok: false; error: string }
> {
  await requireAdmin();
  const supabase = createAdminClient();
  const { data, error } = await supabase
    .from("coupons")
    .update({ active: false })
    .eq("active", true)
    .eq("is_deleted", false)
    .select("code");
  if (error) return { ok: false, error: error.message };
  revalidatePath("/dashboard/offers");
  return { ok: true, codes: (data ?? []).map((r) => r.code) };
}

/** Switch a given set of codes on or off — the Undo for stopAllCouponsAction. */
export async function setCouponsActiveAction(
  codes: string[],
  active: boolean,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = couponCodes.safeParse(codes);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  if (parsed.data.length === 0) return { ok: true };

  const supabase = createAdminClient();
  for (const part of chunks(parsed.data)) {
    const { error } = await supabase
      .from("coupons")
      .update({ active })
      .in("code", part)
      .eq("is_deleted", false);
    if (error) return { ok: false, error: error.message };
  }
  revalidatePath("/dashboard/offers");
  return { ok: true };
}
