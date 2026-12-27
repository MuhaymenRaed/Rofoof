import type { MetadataRoute } from "next";
import { getCategories } from "@/lib/data/catalog";

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.rofoof.net";

/**
 * The list of public URLs we want indexed. Kept to the pages that render
 * distinct, crawlable content — the store's category filters live in the
 * client (?cat=…) and return the same server HTML, so listing them would only
 * create duplicate-content noise. Each category's own page (/section/<code>) is
 * a page of its own and is listed.
 *
 * Reachable at /sitemap.xml; submit that URL in Google Search Console.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const categories = await getCategories();
  return [
    { url: BASE, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${BASE}/store`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE}/special`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    ...categories.map((c) => ({
      url: `${BASE}/section/${encodeURIComponent(c.code)}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.8,
    })),
    { url: `${BASE}/favorites`, lastModified: now, changeFrequency: "weekly", priority: 0.3 },
  ];
}
