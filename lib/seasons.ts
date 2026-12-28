import type { DictKey } from "./i18n";

/**
 * Seasonal dress for the storefront: what drifts behind the content on every
 * page, and the one-off welcome flurry on the home page.
 *
 * ONE switch for the admin, stored as one column (`settings.seasonal_theme`):
 * the id of the season that is on, or "none". A new season is a new entry in
 * SEASONS below plus its two labels in lib/i18n.ts; the storefront layers, the
 * dashboard picker and the quick switch all read this registry, so nothing else
 * has to learn its name.
 *
 * Particles are drawn from the SVG sprite in components/season/season-sprites,
 * by kind. A season lists the kinds it uses; repeating a kind weights it, so
 * `["flake", "flake", "sparkle"]` is two-thirds snowflakes.
 */

export const SEASON_IDS = ["none", "christmas"] as const;
export type SeasonId = (typeof SEASON_IDS)[number];
export type ActiveSeasonId = Exclude<SeasonId, "none">;

/** Every shape the sprite sheet can draw, plus the admin's own PNGs ("image"). */
export type ParticleKind =
  | "image"
  | "flake"
  | "crystal"
  | "sparkle"
  | "dot"
  | "cane"
  | "peppermint"
  | "candy";

export interface SeasonDef {
  id: ActiveSeasonId;
  labelKey: DictKey;
  hintKey: DictKey;
  /** the calm drift behind every storefront page */
  ambient: ParticleKind[];
  /** the welcome flurry, once per visit, on the home page */
  intro: ParticleKind[];
}

export const SEASONS: Record<ActiveSeasonId, SeasonDef> = {
  christmas: {
    id: "christmas",
    labelKey: "season.christmas",
    hintKey: "season.christmasHint",
    // Mostly snow, with a glint now and then: the sparkles are what make it
    // read as glittering rather than as dust on the screen.
    ambient: ["flake", "flake", "crystal", "sparkle", "dot"],
    // The flurry is where the sweets live. Kept to a third of the particles so
    // it still reads as snowfall with candy in it, not a candy shower.
    intro: ["flake", "flake", "crystal", "sparkle", "dot", "cane", "peppermint", "candy"],
  },
};

/**
 * What the shop shows when the database has no `seasonal_theme` column yet,
 * i.e. before docs/seasonal-storefront.sql has been run. Christmas, because the
 * code ships in December and the season should not wait on a migration. The
 * migration itself writes the same value, so running it changes nothing a
 * shopper can see; it only gives the admin's switch somewhere to save to.
 */
export const SEASON_FALLBACK: SeasonId = "christmas";

export function toSeasonId(value: unknown): SeasonId | null {
  return typeof value === "string" && (SEASON_IDS as readonly string[]).includes(value)
    ? (value as SeasonId)
    : null;
}

export function seasonDef(id: SeasonId): SeasonDef | null {
  return id === "none" ? null : SEASONS[id];
}

/* --------------------------------- Home note ------------------------------ */

/**
 * The admin's message on the home page, under the hero.
 *
 * Plain text, one field per language. The first line is the headline and any
 * further lines are the supporting text, so the admin gets a two-level layout
 * just by pressing Enter, without a form with two boxes per language.
 */
export interface HomeNote {
  ar: string;
  en: string;
  active: boolean;
  /** "" until the admin picks one: it then follows the season */
  style: NoteStyle | "";
}

/** How the card is dressed: the shop's own look, or the season's. */
export const NOTE_STYLES = ["rofoof", "christmas"] as const;
export type NoteStyle = (typeof NOTE_STYLES)[number];

export const noteStyle = (note: Pick<HomeNote, "style">, season: SeasonId): NoteStyle =>
  note.style || (season === "none" ? "rofoof" : "christmas");

/** Hard cap per language. Enough for an offer and its terms, short enough to stay one glance. */
export const HOME_NOTE_MAX = 160;
/** Lines past this are folded into the last one when the note is shown. */
export const HOME_NOTE_MAX_LINES = 3;

/** Characters as a reader counts them: an emoji or an Arabic letter is one. */
export function noteLength(text: string): number {
  return Array.from(text).length;
}

export interface NoteLayout {
  headline: string;
  body: string;
  /** size step for the headline, 0 (largest) to 3 */
  tier: 0 | 1 | 2 | 3;
}

/**
 * Split a note into headline and body, and choose how large the headline sets.
 *
 * The size follows the HEADLINE's length, not the whole note's: a short
 * "خصم ٣٠٪" with two lines of terms under it should still land as a big
 * number. Long headlines step down so that they wrap onto two or three balanced
 * lines at every width instead of a wall of text.
 */
export function layoutNote(text: string): NoteLayout {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const headline = lines[0] ?? "";
  const rest = lines.slice(1, HOME_NOTE_MAX_LINES);
  // Anything past the line limit is kept, just not given a line of its own.
  if (lines.length > HOME_NOTE_MAX_LINES) {
    rest[rest.length - 1] = [rest[rest.length - 1], ...lines.slice(HOME_NOTE_MAX_LINES)].join(" ");
  }
  const n = noteLength(headline);
  const tier: NoteLayout["tier"] = n <= 22 ? 0 : n <= 42 ? 1 : n <= 72 ? 2 : 3;
  return { headline, body: rest.join("\n"), tier };
}
