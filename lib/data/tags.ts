/** Cache tags for on-demand revalidation (revalidateTag). */
export const TAGS = {
  products: "products",
  categories: "categories",
  fandoms: "fandoms",
  offers: "offers",
  settings: "settings",
  /** the special-orders products (docs/special-orders.sql) */
  special: "special",
  /** units-sold aggregate — invalidated whenever an order is placed */
  sales: "sales",
} as const;
