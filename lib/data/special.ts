import "server-only";
import { createAnonClient } from "@/lib/supabase/anon";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { DEFAULT_VOLUME } from "@/lib/sections";
import { hasTwoSizes, SIZE_CHOICES, SPECIAL_KINDS, type SpecialProduct } from "@/lib/special";

export type SpecialProductRow = Omit<
  Database["public"]["Tables"]["special_products"]["Row"],
  "is_deleted" | "updated_at"
>;

export function mapSpecialProduct(r: SpecialProductRow): SpecialProduct {
  // A kind this version doesn't know yet is still something the shop makes.
  const kind = SPECIAL_KINDS.find((k) => k === r.kind) ?? "other";
  const sizes = SIZE_CHOICES.find((s) => s === r.sizes) ?? "";
  return {
    id: r.id,
    kind,
    nameAr: r.name_ar,
    nameEn: r.name_en,
    descriptionAr: r.description_ar,
    descriptionEn: r.description_en,
    samples: r.samples ?? [],
    categoryCodes: r.category_codes ?? [],
    sizes,
    price: r.price,
    // One left from when the product had two sizes is nobody's price now. A
    // sticker keeps it: a basket may still hold a small sheet.
    priceSmall: kind === "sticker" || hasTwoSizes({ kind, sizes }) ? r.price_small : null,
    pricePerSticker: r.price_per_sticker ?? 0,
    waterproofExtra: r.waterproof_extra,
    musicUrl: r.music_url ?? "",
    musicTitle: r.music_title ?? "",
    musicVolume: r.music_volume ?? DEFAULT_VOLUME,
    active: r.is_active,
    order: r.sort_order,
    createdAt: r.created_at,
  };
}

const BASE_COLUMNS =
  "id, kind, name_ar, name_en, description_ar, description_en, samples, category_codes, price, price_small, price_per_sticker, waterproof_extra, is_active, sort_order, created_at";

/** Newest first. The sizes and the music arrive with docs/00-RUN-THIS.sql; until
 *  it has run, the columns before them are the whole product. */
export const SPECIAL_COLUMN_SETS = [`${BASE_COLUMNS}, sizes, music_url, music_title, music_volume`, BASE_COLUMNS];
export const NEW_SPECIAL_COLUMNS = /sizes|music_(url|title|volume)/;

/** A column of this name isn't there yet: 42703 from a read, PGRST204 from a write. */
export function isMissingColumn(error: { code?: string; message?: string } | null, name: RegExp): boolean {
  return (error?.code === "42703" || error?.code === "PGRST204") && name.test(error.message ?? "");
}

/** The table isn't there: docs/special-orders.sql hasn't been run. */
export function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

/**
 * Every live special product, admin's order first. Part of getStorefront()
 * (./catalog.ts).
 */
export async function readSpecialProducts(): Promise<SpecialProduct[]> {
  const supabase = createAnonClient();
  const read = (columns: string) =>
    supabase
      .from("special_products")
      .select(columns)
      .eq("is_active", true)
      .eq("is_deleted", false)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
  let { data, error } = await read(SPECIAL_COLUMN_SETS[0]);
  if (isMissingColumn(error, NEW_SPECIAL_COLUMNS)) ({ data, error } = await read(SPECIAL_COLUMN_SETS[1]));
  if (isMissingTable(error)) return [];
  if (error) throw error;
  return (data as unknown as SpecialProductRow[]).map(mapSpecialProduct);
}

/**
 * Every special product for the dashboard, hidden ones included, straight from
 * the database: an admin has to see what they just saved, not what the cache
 * still holds. `missing` says the SQL that adds the sizes is still to be run.
 * Callers gate with requireAdmin() first — this reads past RLS.
 */
export async function getAllSpecialProducts(): Promise<{ products: SpecialProduct[]; missing: boolean }> {
  const read = (columns: string) =>
    createAdminClient()
      .from("special_products")
      .select(columns)
      .eq("is_deleted", false)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
  let { data, error } = await read(SPECIAL_COLUMN_SETS[0]);
  const missing = isMissingColumn(error, NEW_SPECIAL_COLUMNS) || isMissingTable(error);
  if (isMissingColumn(error, NEW_SPECIAL_COLUMNS)) ({ data, error } = await read(SPECIAL_COLUMN_SETS[1]));
  if (error) {
    if (!isMissingTable(error)) console.error("[special] getAllSpecialProducts failed:", error);
    return { products: [], missing };
  }
  return { products: (data as unknown as SpecialProductRow[]).map(mapSpecialProduct), missing };
}
