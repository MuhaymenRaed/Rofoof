"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NEW_SECTION_COLUMNS } from "@/lib/data/sections";
import { isMissingColumn, isMissingTable } from "@/lib/data/special";
import { TAGS } from "@/lib/data/tags";
import { isR2Url } from "@/lib/r2";
import { HOME_SECTION, MAX_PARTICLE_IMAGES, SECTION_CODE_RE, type HomeMusic, type SectionStyle } from "@/lib/sections";

/** Ours or nothing: what is saved here is drawn and played on every page. */
const media = z.string().max(500).refine((u) => u === "" || isR2Url(u), "not_our_media");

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
});

const failure = (error: { code?: string; message: string }) => ({
  ok: false as const,
  error:
    isMissingTable(error) || isMissingColumn(error, NEW_SECTION_COLUMNS) ? "migration_missing" : error.message,
});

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
  let { error } = await supabase.from("section_styles").upsert({ ...row, cover_url: s.coverUrl });
  // That column arrives with docs/00-RUN-THIS.sql. A look that doesn't use it
  // still saves; one that does says which file to run.
  if (isMissingColumn(error, NEW_SECTION_COLUMNS) && !s.coverUrl) {
    ({ error } = await supabase.from("section_styles").upsert(row));
  }
  if (error) return failure(error);

  revalidateTag(TAGS.settings, "max");
  // The styles travel with the store provider, which is on every page.
  revalidatePath("/", "layout");
  return { ok: true };
}

const trackSchema = z.object({ url: media, title: z.string().trim().max(120), active: z.boolean() });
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
  let { error } = await supabase.from("section_styles").upsert({
    ...row,
    intro_active: intro.active && intro.url !== "",
    intro_url: intro.url,
    intro_title: intro.title,
  });
  if (isMissingColumn(error, NEW_SECTION_COLUMNS) && !intro.url) {
    ({ error } = await supabase.from("section_styles").upsert(row));
  }
  if (error) return failure(error);

  revalidateTag(TAGS.settings, "max");
  revalidatePath("/", "layout");
  return { ok: true };
}
