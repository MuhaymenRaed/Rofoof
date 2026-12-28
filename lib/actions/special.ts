"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { refreshShop } from "@/lib/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  isMissingColumn,
  isMissingTable,
  mapSpecialProduct,
  NEW_SPECIAL_COLUMNS,
  SPECIAL_COLUMN_SETS,
  type SpecialProductRow,
} from "@/lib/data/special";
import { isR2Url } from "@/lib/r2";
import { DEFAULT_VOLUME, MIN_VOLUME } from "@/lib/sections";
import { hasTwoSizes, SIZE_CHOICES, SPECIAL_KINDS, type SpecialProduct } from "@/lib/special";

/**
 * The admin's side of special orders (docs/special-orders.sql). Every write
 * goes through the admin's own session, so RLS checks is_admin() a second time
 * after requireAdmin().
 */

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/** The kinds the table took before docs/00-RUN-THIS.sql added two. */
const FIRST_KINDS: readonly string[] = ["sticker", "brooch", "medal", "poster"];

const failure = (error: { code?: string; message: string }) => ({
  ok: false as const,
  error: isMissingTable(error) || isMissingColumn(error, NEW_SPECIAL_COLUMNS) ? "migration_missing" : error.message,
});

async function revalidateSpecial() {
  await refreshShop("special");
  // The store's custom-order card shows the lowest price, so every page that
  // carries the catalogue is stale too.
  revalidatePath("/", "layout");
}

const money = z.number().int().min(0).max(10_000_000);
const media = z.string().max(500).refine((u) => u === "" || isR2Url(u), "not_our_media");

const productSchema = z.object({
  /** absent = a new product */
  id: z.string().uuid().optional(),
  kind: z.enum(SPECIAL_KINDS),
  nameAr: z.string().trim().min(1).max(120),
  nameEn: z.string().trim().max(120),
  descriptionAr: z.string().trim().max(2000),
  descriptionEn: z.string().trim().max(2000),
  /** the card's picture */
  samples: z.array(z.string().url().max(500).refine(isR2Url, "not_our_media")).max(12),
  sizes: z.enum(SIZE_CHOICES),
  price: money,
  priceSmall: money.nullable(),
  pricePerSticker: money,
  waterproofExtra: money.nullable(),
  musicUrl: media,
  musicTitle: z.string().trim().max(120),
  musicVolume: z.number().int().min(MIN_VOLUME).max(100),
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
    price: p.price,
    // One size has one price; only a sheet keeps its own, for the baskets that
    // still hold one.
    price_small: hasTwoSizes(p) ? p.priceSmall : p.kind === "sticker" ? p.price : null,
    price_per_sticker: p.kind === "sticker" ? p.pricePerSticker : 0,
    waterproof_extra: p.waterproofExtra,
    is_active: p.active,
  };
  const newer = {
    sizes: p.sizes,
    music_url: p.musicUrl,
    music_title: p.musicUrl ? p.musicTitle : "",
    music_volume: p.musicUrl ? p.musicVolume : DEFAULT_VOLUME,
  };
  /** What a database without docs/00-RUN-THIS.sql can hold whole: a product of
   *  the first kinds, in the sizes its kind always had, without music. */
  const plain =
    FIRST_KINDS.includes(p.kind) && !p.musicUrl && hasTwoSizes(p) === hasTwoSizes({ kind: p.kind, sizes: "" }) && p.sizes !== "small";

  const write = async <T extends { error: { code?: string; message: string } | null }>(
    run: (values: typeof row & Partial<typeof newer>, columns: string) => PromiseLike<T>,
  ): Promise<T> => {
    const first = await run({ ...row, ...newer }, SPECIAL_COLUMN_SETS[0]);
    // Refused rather than saved as something the admin didn't set.
    if (!plain || !isMissingColumn(first.error, NEW_SPECIAL_COLUMNS)) return first;
    return run(row, SPECIAL_COLUMN_SETS[1]);
  };

  const supabase = await createSupabaseServerClient();
  if (p.id) {
    const id = p.id;
    // The kind never changes: baskets and past orders were built on it.
    const { data, error } = await write((values, columns) =>
      supabase
        .from("special_products")
        .update({ ...values, updated_at: new Date().toISOString() })
        .eq("id", id)
        .eq("is_deleted", false)
        .select(columns)
        .maybeSingle(),
    );
    if (error) return failure(error);
    if (!data) return { ok: false, error: "not_found" };
    await revalidateSpecial();
    return { ok: true, product: mapSpecialProduct(data as unknown as SpecialProductRow) };
  }

  // A new product goes last: the general ones lead.
  const { data: last } = await supabase
    .from("special_products")
    .select("sort_order")
    .eq("is_deleted", false)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await write((values, columns) =>
    supabase
      .from("special_products")
      .insert({ ...values, kind: p.kind, sort_order: (last?.sort_order ?? 0) + 1 })
      .select(columns)
      .single(),
  );
  if (error) return failure(error);
  await revalidateSpecial();
  return { ok: true, product: mapSpecialProduct(data as unknown as SpecialProductRow) };
}

const idSchema = z.string().uuid();

/** Change one product, and say so if there was none to change. */
async function change(
  id: string,
  values: { is_active?: boolean; is_deleted?: boolean },
): Promise<Result> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { ok: false, error: "invalid_input" };
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("special_products")
    .update({ ...values, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id");
  if (error) return failure(error);
  if (data.length === 0) return { ok: false, error: "not_found" };
  await revalidateSpecial();
  return { ok: true };
}

/** Show or hide a product. A hidden one leaves customers' baskets with a note. */
export async function setSpecialActiveAction(id: string, active: boolean): Promise<Result> {
  return change(id, { is_active: active === true });
}

/** Soft delete: past orders keep pointing at something that existed. */
export async function deleteSpecialProductAction(id: string): Promise<Result> {
  return change(id, { is_deleted: true });
}

/** Bring back a product just deleted, as it was. */
export async function restoreSpecialProductAction(id: string): Promise<Result> {
  return change(id, { is_deleted: false });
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
  await revalidateSpecial();
  return { ok: true };
}
