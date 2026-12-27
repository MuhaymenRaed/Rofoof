import "server-only";
import { unstable_cache } from "next/cache";
import { createAnonClient } from "@/lib/supabase/anon";
import { TAGS } from "./tags";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { SPECIAL_KINDS, type SpecialKind, type SpecialProduct } from "@/lib/special";

type SpecialProductRow = Omit<
  Database["public"]["Tables"]["special_products"]["Row"],
  "is_deleted" | "updated_at"
>;

export function mapSpecialProduct(r: SpecialProductRow): SpecialProduct {
  return {
    id: r.id,
    kind: (SPECIAL_KINDS as readonly string[]).includes(r.kind) ? (r.kind as SpecialKind) : "brooch",
    nameAr: r.name_ar,
    nameEn: r.name_en,
    descriptionAr: r.description_ar,
    descriptionEn: r.description_en,
    samples: r.samples ?? [],
    categoryCodes: r.category_codes ?? [],
    price: r.price,
    priceSmall: r.price_small,
    waterproofExtra: r.waterproof_extra,
    active: r.is_active,
    order: r.sort_order,
    createdAt: r.created_at,
  };
}

export const SPECIAL_COLUMNS =
  "id, kind, name_ar, name_en, description_ar, description_en, samples, category_codes, price, price_small, waterproof_extra, is_active, sort_order, created_at";

/** The table isn't there: docs/special-orders.sql hasn't been run. */
export function isMissingTable(error: { code?: string } | null): boolean {
  return error?.code === "42P01" || error?.code === "PGRST205";
}

/**
 * Every live special product, admin's order first. Empty both when there are
 * none and when the table doesn't exist yet — /special then shows the classic
 * custom requests instead (legacySpecialProducts), so there is always a way to
 * order a custom design.
 */
const cachedSpecialProducts = unstable_cache(
  async (): Promise<SpecialProduct[]> => {
    const supabase = createAnonClient();
    const { data, error } = await supabase
      .from("special_products")
      .select(SPECIAL_COLUMNS)
      .eq("is_active", true)
      .eq("is_deleted", false)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (isMissingTable(error)) return [];
    if (error) throw error;
    return data.map(mapSpecialProduct);
  },
  ["catalog:special-products"],
  { tags: [TAGS.special], revalidate: 300 },
);

/**
 * Every special product for the dashboard, hidden ones included, straight from
 * the database: an admin has to see what they just saved, not what the cache
 * still holds. `missing` says the table isn't there yet. Callers gate with
 * requireAdmin() first — this reads past RLS.
 */
export async function getAllSpecialProducts(): Promise<{ products: SpecialProduct[]; missing: boolean }> {
  const { data, error } = await createAdminClient()
    .from("special_products")
    .select(SPECIAL_COLUMNS)
    .eq("is_deleted", false)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    if (!isMissingTable(error)) console.error("[special] getAllSpecialProducts failed:", error);
    return { products: [], missing: isMissingTable(error) };
  }
  return { products: data.map(mapSpecialProduct), missing: false };
}

export async function getSpecialProducts(): Promise<SpecialProduct[]> {
  try {
    return await cachedSpecialProducts();
  } catch (error) {
    console.error("[special] getSpecialProducts failed:", error);
    return [];
  }
}
