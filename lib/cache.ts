import "server-only";
import { revalidatePath, revalidateTag } from "next/cache";
import { markChanged } from "@/lib/data/shared-copy";
import { TAGS } from "@/lib/data/tags";

/**
 * Something shoppers see has changed: drop what was built from it, here and in
 * the copy every render shares (lib/data/shared-copy.ts).
 *
 * Deliberately NOT in a "use server" file: every top-level export of one of
 * those becomes a Server Action anyone can call (see the restock queue's first
 * draft, which took the entire site down by exporting a helper like this one
 * from lib/actions/products.ts).
 */
export async function refreshShop(tag: Exclude<keyof typeof TAGS, "sales">) {
  revalidateTag(TAGS[tag], "max");
  await markChanged();
}

/** After anything that changes what a product looks like or how much of it is
 *  left: stock, price, categories, etc. */
export async function revalidateCatalog() {
  await refreshShop("products");
  revalidatePath("/");
  revalidatePath("/store");
  revalidatePath("/dashboard/inventory");
}
