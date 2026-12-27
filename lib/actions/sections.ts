"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isMissingTable } from "@/lib/data/special";
import { TAGS } from "@/lib/data/tags";
import { isR2Url } from "@/lib/r2";
import { MAX_PARTICLE_IMAGES, SECTION_CODE_RE, type SectionStyle } from "@/lib/sections";

/** Ours or nothing: what is saved here is drawn and played on every page. */
const media = z.string().max(500).refine((u) => u === "" || isR2Url(u), "not_our_media");

// The same limits as the table's CHECKs (docs/sections-and-notifications.sql).
const styleSchema = z.object({
  code: z.string().regex(SECTION_CODE_RE),
  titleAr: z.string().trim().max(80),
  titleEn: z.string().trim().max(80),
  taglineAr: z.string().trim().max(200),
  taglineEn: z.string().trim().max(200),
  imageUrl: media,
  particlesActive: z.boolean(),
  particleImages: z.array(z.string().max(500).refine(isR2Url, "not_our_media")).max(MAX_PARTICLE_IMAGES),
  musicActive: z.boolean(),
  musicUrl: media,
  musicTitle: z.string().trim().max(120),
  musicLoop: z.boolean(),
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
  const { error } = await supabase.from("section_styles").upsert({
    code: s.code,
    title_ar: s.titleAr,
    title_en: s.titleEn,
    tagline_ar: s.taglineAr,
    tagline_en: s.taglineEn,
    image_url: s.imageUrl,
    particles_active: s.particlesActive,
    particle_images: s.particleImages,
    // "On" with nothing to play would show customers a button that does nothing.
    music_active: s.musicActive && s.musicUrl !== "",
    music_url: s.musicUrl,
    music_title: s.musicTitle,
    music_loop: s.musicLoop,
    updated_at: new Date().toISOString(),
  });
  if (error) return { ok: false, error: isMissingTable(error) ? "migration_missing" : error.message };

  revalidateTag(TAGS.settings, "max");
  // The styles travel with the store provider, which is on every page.
  revalidatePath("/", "layout");
  return { ok: true };
}
