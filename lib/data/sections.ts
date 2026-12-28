import "server-only";
import { createAnonClient } from "@/lib/supabase/anon";
import type { Database } from "@/lib/supabase/types";
import { isMissingColumn, isMissingTable } from "./special";
import { DEFAULT_VOLUME, type SectionStyle } from "@/lib/sections";

type SectionStyleRow = Database["public"]["Tables"]["section_styles"]["Row"];

const COLUMNS =
  "code, title_ar, title_en, tagline_ar, tagline_en, image_url, particles_active, particle_images, music_active, music_url, music_title, music_loop";

/** What came after the table: the section's own picture and the opening track. */
const COVER_COLUMNS = "cover_url, intro_active, intro_url, intro_title";
/** How loud each track plays: docs/00-RUN-THIS.sql. */
const VOLUME_COLUMNS = "music_volume, intro_volume";
export const NEW_SECTION_COLUMNS = /cover_url|intro_(active|url|title|volume)|music_volume/;

/**
 * Every section's look and sound, by code. Small (a row per section) and
 * needed on every page, so it travels with the settings. A section without a
 * row — or a database without the table — simply looks the way it does today.
 * Part of getStorefront() (./catalog.ts).
 */
export async function readSectionStyles(): Promise<Record<string, SectionStyle>> {
  const supabase = createAnonClient();
  const read = (columns: string) => supabase.from("section_styles").select(columns);
  let { data, error } = await read(`${COLUMNS}, ${COVER_COLUMNS}, ${VOLUME_COLUMNS}`);
  if (isMissingColumn(error, NEW_SECTION_COLUMNS)) ({ data, error } = await read(`${COLUMNS}, ${COVER_COLUMNS}`));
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
      musicVolume: r.music_volume ?? DEFAULT_VOLUME,
      introVolume: r.intro_volume ?? DEFAULT_VOLUME,
    };
  }
  return out;
}

/** Whether the SQL is still to be run: the dashboard says so up front rather
 *  than after the admin's work. */
export async function sectionStylesMissing(): Promise<boolean> {
  const { error } = await createAnonClient().from("section_styles").select("code, music_volume").limit(1);
  return isMissingTable(error) || isMissingColumn(error, NEW_SECTION_COLUMNS);
}
