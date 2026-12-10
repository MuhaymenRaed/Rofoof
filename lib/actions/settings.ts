"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  HOME_NOTE_MAX,
  SEASON_IDS,
  noteLength,
  type HomeNote,
  type SeasonId,
} from "@/lib/seasons";
import { requireAdmin } from "@/lib/auth/dal";
import { TAGS } from "@/lib/data/tags";

const schema = z.object({
  ar: z.string().trim().max(200),
  en: z.string().trim().max(200),
  active: z.boolean(),
});

export type AnnouncementInput = z.infer<typeof schema>;

export async function updateAnnouncementAction(
  input: AnnouncementInput,
): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.from("settings").upsert({
    id: true,
    announcement_ar: parsed.data.ar,
    announcement_en: parsed.data.en,
    announcement_active: parsed.data.active,
  });
  if (error) return { ok: false, error: error.message };

  revalidateTag(TAGS.settings, "max");
  revalidatePath("/");
  return { ok: true };
}


/* ------------------------- Seasonal storefront --------------------------- */

/**
 * PostgREST's ways of saying "that column isn't there": PGRST204 is what a
 * WRITE gets (the schema cache has no such column), 42703 is Postgres' own
 * undefined_column, which a read gets. Both mean docs/seasonal-storefront.sql
 * hasn't been run, and the admin should be told so rather than shown a raw
 * error or — worse — a "saved" for a switch that did nothing.
 */
function isMissingColumn(error: { code?: string } | null): boolean {
  return error?.code === "PGRST204" || error?.code === "42703";
}

function revalidateStorefront() {
  revalidateTag(TAGS.settings, "max");
  // The season dresses every page, so every page's cached HTML is stale.
  revalidatePath("/", "layout");
}

const seasonSchema = z.object({ season: z.enum(SEASON_IDS) });

/** Switch the storefront's seasonal dress on or off (admin). */
export async function updateSeasonAction(input: {
  season: SeasonId;
}): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const parsed = seasonSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("settings")
    .update({ seasonal_theme: parsed.data.season })
    .eq("id", true);
  if (error) return { ok: false, error: isMissingColumn(error) ? "migration_missing" : error.message };

  revalidateStorefront();
  return { ok: true };
}

const noteText = z
  .string()
  .max(HOME_NOTE_MAX * 4)
  // Trim each line, drop blank runs, and count like a reader would (an emoji is
  // one character) — the same rules the editor's counter uses.
  .transform((s) =>
    s
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((l) => l.trim())
      .join("\n")
      .replace(/\n{2,}/g, "\n")
      .trim(),
  )
  .refine((s) => noteLength(s) <= HOME_NOTE_MAX, "too_long");

const homeNoteSchema = z.object({
  ar: noteText,
  en: noteText,
  active: z.boolean(),
});

/** Save the message under the home-page hero (admin). */
export async function updateHomeNoteAction(
  input: HomeNote,
): Promise<{ ok: true; note: HomeNote } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = homeNoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  const note = parsed.data;
  // Showing an empty card would be worse than showing none.
  if (note.active && !note.ar && !note.en) return { ok: false, error: "note_empty" };

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("settings")
    .update({
      home_note_ar: note.ar,
      home_note_en: note.en,
      home_note_active: note.active,
    })
    .eq("id", true);
  if (error) return { ok: false, error: isMissingColumn(error) ? "migration_missing" : error.message };

  revalidateStorefront();
  return { ok: true, note };
}
