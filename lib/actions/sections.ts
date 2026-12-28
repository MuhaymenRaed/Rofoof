"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { refreshShop } from "@/lib/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NEW_SECTION_COLUMNS } from "@/lib/data/sections";
import { isMissingColumn, isMissingTable } from "@/lib/data/special";
import { isR2Url } from "@/lib/r2";
import {
  DEFAULT_VOLUME,
  HOME_SECTION,
  MAX_PARTICLE_IMAGES,
  MIN_VOLUME,
  SECTION_CODE_RE,
  type HomeMusic,
  type SectionStyle,
} from "@/lib/sections";

/** Ours or nothing: what is saved here is drawn and played on every page. */
const media = z.string().max(500).refine((u) => u === "" || isR2Url(u), "not_our_media");
const volume = z.number().int().min(MIN_VOLUME).max(100);

// The same limits as the table's CHECKs.
const styleSchema = z.object({
  code: z.string().regex(SECTION_CODE_RE),
  titleAr: z.string().trim().max(80),
  titleEn: z.string().trim().max(80),
  taglineAr: z.string().trim().max(200),
  taglineEn: z.string().trim().max(200),
  imageUrl: media,
  coverUrl: media,
  particlesActive: z.boolean(),
  particleImages: z.array(z.string().max(500).refine(isR2Url, "not_our_media")).max(MAX_PARTICLE_IMAGES),
  musicActive: z.boolean(),
  musicUrl: media,
  musicTitle: z.string().trim().max(120),
  musicLoop: z.boolean(),
  introActive: z.boolean(),
  introUrl: media,
  introTitle: z.string().trim().max(120),
  musicVolume: volume,
  introVolume: volume,
});

const failure = (error: { code?: string; message: string }) => ({
  ok: false as const,
  error:
    isMissingTable(error) || isMissingColumn(error, NEW_SECTION_COLUMNS) ? "migration_missing" : error.message,
});

/**
 * How loud, if the database can hold it. Those columns arrive with
 * docs/00-RUN-THIS.sql: without them everything plays at DEFAULT_VOLUME, so a
 * look saved at that still saves, and any other is refused with the file's name
 * rather than forgotten.
 */
async function loudness<T extends { music_volume?: number; intro_volume?: number }>(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  volumes: T,
): Promise<T | object> {
  if (Object.values(volumes).some((v) => v !== DEFAULT_VOLUME)) return volumes;
  const { error } = await supabase.from("section_styles").select("music_volume, intro_volume").limit(1);
  return isMissingColumn(error, NEW_SECTION_COLUMNS) ? {} : volumes;
}

/** Save how one section looks and sounds. Its row is made the first time. */
export async function saveSectionStyleAction(
  input: SectionStyle,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = styleSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const s = parsed.data;

  // The admin's own session, so RLS checks is_admin() a second time.
  const supabase = await createSupabaseServerClient();
  const row = {
    code: s.code,
    title_ar: s.titleAr,
    title_en: s.titleEn,
    tagline_ar: s.taglineAr,
    tagline_en: s.taglineEn,
    image_url: s.imageUrl,
    particles_active: s.particlesActive,
    particle_images: s.particleImages,
    // The home page's tracks have a panel and an action of their own; sending
    // them from here could put back one the admin has just replaced there.
    ...(s.code === HOME_SECTION
      ? {}
      : {
          // "On" with nothing to play would show customers a dead button.
          music_active: s.musicActive && s.musicUrl !== "",
          music_url: s.musicUrl,
          music_title: s.musicTitle,
          music_loop: s.musicLoop,
        }),
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("section_styles").upsert(
    s.code === HOME_SECTION
      ? { ...row, cover_url: s.coverUrl }
      : { ...row, cover_url: s.coverUrl, ...(await loudness(supabase, { music_volume: s.musicVolume })) },
  );
  if (error) return failure(error);

  await refreshShop("settings");
  // The styles travel with the store provider, which is on every page.
  revalidatePath("/", "layout");
  return { ok: true };
}

const trackSchema = z.object({ url: media, title: z.string().trim().max(120), active: z.boolean(), volume });
const homeMusicSchema = z.object({ intro: trackSchema, music: trackSchema });

/** Save the home page's opening track and the long one that follows it. */
export async function saveHomeMusicAction(
  input: HomeMusic,
): Promise<{ ok: true } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = homeMusicSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const { intro, music } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const row = {
    code: HOME_SECTION,
    music_active: music.active && music.url !== "",
    music_url: music.url,
    music_title: music.title,
    music_loop: true,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("section_styles").upsert({
    ...row,
    intro_active: intro.active && intro.url !== "",
    intro_url: intro.url,
    intro_title: intro.title,
    ...(await loudness(supabase, { music_volume: music.volume, intro_volume: intro.volume })),
  });
  if (error) return failure(error);

  await refreshShop("settings");
  revalidatePath("/", "layout");
  return { ok: true };
}
