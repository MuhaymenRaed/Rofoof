"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isMissingColumn,
  isMissingTable,
  mapSpecialProduct,
  SPECIAL_COLUMN_SETS,
  type SpecialProductRow,
} from "@/lib/data/special";
import { TAGS } from "@/lib/data/tags";
import { isR2Url } from "@/lib/r2";
import { hasSizes, SPECIAL_KINDS, type SpecialProduct } from "@/lib/special";

/**
 * The admin's side of special orders (docs/special-orders.sql). Every write
 * goes through the admin's own session, so RLS checks is_admin() a second time
 * after requireAdmin().
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** PGRST202: PostgREST knows no function of that name. */
const failure = (error: { code?: string; message: string }) => ({
  ok: false as const,
  error:
    isMissingTable(error) || isMissingColumn(error, /price_per_sticker/) || error.code === "PGRST202"
      ? "migration_missing"
      : error.message,
});

function revalidateSpecial() {
  revalidateTag(TAGS.special, "max");
  // The store's custom-order card shows the lowest price, so every page that
  // carries the catalogue is stale too.
  revalidatePath("/", "layout");
}

const money = z.number().int().min(0).max(10_000_000);

const productSchema = z.object({
  /** absent = a new product */
  id: z.string().uuid().optional(),
  kind: z.enum(SPECIAL_KINDS),
  nameAr: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().max(120),
  descriptionAr: z.string().trim().max(2000),
  descriptionEn: z.string().trim().max(2000),
  samples: z.array(z.string().url().max(500).refine(isR2Url, "not_our_media")).max(12),
  categoryCodes: z.array(z.string().trim().min(1).max(60)).max(20),
  price: money,
  priceSmall: money.nullable(),
  pricePerSticker: money,
  waterproofExtra: money.nullable(),
  active: z.boolean(),
}).refine((p) => p.price > 0 || (p.kind === "sticker" && p.pricePerSticker > 0), "no_price");

export type SaveSpecialInput = z.input<typeof productSchema>;

/** Create or update one special product; returns it as saved. */
export async function saveSpecialProductAction(
  input: SaveSpecialInput,
): Promise<Result<{ product: SpecialProduct }>> {
  await requireAdmin();
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const p = parsed.data;

  const row = {
    name_ar: p.nameAr,
    name_en: p.nameEn,
    description_ar: p.descriptionAr,
    description_en: p.descriptionEn,
    samples: p.samples,
    category_codes: p.categoryCodes,
    price: p.price,
    price_small: hasSizes(p.kind) ? p.priceSmall : null,
    waterproof_extra: p.waterproofExtra,
    is_active: p.active,
  };
  const perSticker = p.kind === "sticker" ? p.pricePerSticker : 0;

  /**
   * The price per sticker lives in a column that docs/00-RUN-THIS.sql adds.
   * Without it a product that doesn't use one still saves; one that does is
   * refused, rather than saved at a price the admin didn't set.
   */
  const write = async <T extends { error: { code?: string; message: string } | null }>(
    run: (extra: { price_per_sticker?: number }, columns: string) => PromiseLike<T>,
  ): Promise<T> => {
    const first = await run({ price_per_sticker: perSticker }, SPECIAL_COLUMN_SETS[0]);
    if (perSticker > 0 || !isMissingColumn(first.error, /price_per_sticker/)) return first;
    return run({}, SPECIAL_COLUMN_SETS[1]);
  };

  const supabase = await createSupabaseServerClient();
  // A place_order() from before docs/00-RUN-THIS.sql sells every brooch at the
  // large price. A small one of its own would be shown and never charged, so it
  // is refused until checkout says it can price by size.
  if (p.kind === "brooch" && p.priceSmall !== null && p.priceSmall !== p.price) {
    const { error } = await supabase.rpc("special_sizes");
    if (error) return failure(error);
  }
  if (p.id) {
    const id = p.id;
    // The kind never changes: baskets and past orders were built on it.
    const { data, error } = await write((extra, columns) =>
      supabase
        .from("special_products")
        .update({ ...row, ...extra, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("is_deleted", false)
        .select(columns)
        .maybeSingle(),
    );
    if (error) return failure(error);
    if (!data) return { ok: false, error: "not_found" };
    revalidateSpecial();
    return { ok: true, product: mapSpecialProduct(data as unknown as SpecialProductRow) };
  }

  // A new product goes first: it is what the admin wants customers to see.
  const { data: first } = await supabase
    .from("special_products")
    .select("sort_order")
    .eq("is_deleted", false)
    .order("sort_order", { ascending: true })
    .limit(1)
    .maybeSingle();
  const { data, error } = await write((extra, columns) =>
    supabase
      .from("special_products")
      .insert({ ...row, ...extra, kind: p.kind, sort_order: (first?.sort_order ?? 1) - 1 })
      .select(columns)
      .single(),
  );
  if (error) return failure(error);
  revalidateSpecial();
  return { ok: true, product: mapSpecialProduct(data as unknown as SpecialProductRow) };
}

const idSchema = z.string().uuid();

/** Show or hide a product. A hidden one leaves customers' baskets with a note. */
export async function setSpecialActiveAction(id: string, active: boolean): Promise<Result> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { ok: false, error: "invalid_input" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("special_products")
    .update({ is_active: active === true, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return failure(error);
  revalidateSpecial();
  return { ok: true };
}

/** Soft delete: past orders keep pointing at something that existed. */
export async function deleteSpecialProductAction(id: string): Promise<Result> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { ok: false, error: "invalid_input" };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("special_products")
    .update({ is_deleted: true, is_active: false, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) return failure(error);
  revalidateSpecial();
  return { ok: true };
}

/** Save the order the admin arranged the cards in, as a whole. */
export async function orderSpecialProductsAction(ids: string[]): Promise<Result> {
  await requireAdmin();
  const parsed = z.array(idSchema).min(1).max(200).safeParse(ids);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const supabase = await createSupabaseServerClient();
  const results = await Promise.all(
    parsed.data.map((id, i) => supabase.from("special_products").update({ sort_order: i }).eq("id", id)),
  );
  const failed = results.find((r) => r.error)?.error;
  if (failed) return failure(failed);
  revalidateSpecial();
  return { ok: true };
}
