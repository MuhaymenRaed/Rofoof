import "server-only";
import { unstable_cache } from "next/cache";
import { createAnonClient } from "@/lib/supabase/anon";
import { TAGS } from "./tags";
import type { Database } from "@/lib/supabase/types";
import { isMissingColumn, isMissingTable } from "./special";
import type { SectionStyle } from "@/lib/sections";

type SectionStyleRow = Database["public"]["Tables"]["section_styles"]["Row"];

const COLUMNS =
  "code, title_ar, title_en, tagline_ar, tagline_en, image_url, particles_active, particle_images, music_active, music_url, music_title, music_loop";

/** The columns docs/00-RUN-THIS.sql adds: the section's own picture, and the
 *  home page's opening track. */
export const NEW_SECTION_COLUMNS = /cover_url|intro_(active|url|title)/;

/**
 * Every section's look and sound, by code. Small (a row per section) and
 * needed on every page, so it travels with the settings. A section without a
 * row — or a database without the table — simply looks the way it does today.
 */
const cachedSectionStyles = unstable_cache(
  async (): Promise<Record<string, SectionStyle>> => {
    const supabase = createAnonClient();
    const read = (columns: string) => supabase.from("section_styles").select(columns);
    let { data, error } = await read(`${COLUMNS}, cover_url, intro_active, intro_url, intro_title`);
    if (isMissingColumn(error, NEW_SECTION_COLUMNS)) ({ data, error } = await read(COLUMNS));
    if (isMissingTable(error)) return {};
    if (error) throw error;
    const out: Record<string, SectionStyle> = {};
    for (const r of data as unknown as SectionStyleRow[]) {
      out[r.code] = {
        code: r.code,
        titleAr: r.title_ar,
        titleEn: r.title_en,
        taglineAr: r.tagline_ar,
        taglineEn: r.tagline_en,
        imageUrl: r.image_url,
        coverUrl: r.cover_url ?? "",
        particlesActive: r.particles_active,
        particleImages: r.particle_images ?? [],
        musicActive: r.music_active,
        musicUrl: r.music_url,
        musicTitle: r.music_title,
        musicLoop: r.music_loop,
        introActive: r.intro_active ?? false,
        introUrl: r.intro_url ?? "",
        introTitle: r.intro_title ?? "",
      };
    }
    return out;
  },
  ["catalog:section-styles"],
  { tags: [TAGS.settings], revalidate: 300 },
);

/** Whether the SQL is still to be run: the dashboard says so up front rather
 *  than after the admin's work. */
export async function sectionStylesMissing(): Promise<boolean> {
  const { error } = await createAnonClient().from("section_styles").select("code, cover_url").limit(1);
  return isMissingTable(error) || isMissingColumn(error, NEW_SECTION_COLUMNS);
}

export async function getSectionStyles(): Promise<Record<string, SectionStyle>> {
  try {
    return await cachedSectionStyles();
  } catch (error) {
    console.error("[sections] getSectionStyles failed:", error);
    return {};
  }
}
