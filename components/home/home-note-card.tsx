"use client";

import type { ReactNode } from "react";
import { Snowflake, Sparkles } from "@/components/icons";
import { layoutNote, type HomeNote } from "@/lib/seasons";
import type { Lang } from "@/lib/i18n";

/**
 * Headline sizes by the note's length tier (lib/seasons.ts layoutNote).
 *
 * Fluid between a 320px phone and a desktop, so a short "خصم ٣٠٪" lands as a
 * banner everywhere and a long sentence steps down to stay two or three
 * balanced lines instead of a wall. The floor of each step is what a 320px
 * screen gets; none of them is under 16px.
 */
const HEADLINE_SIZE = [
  "clamp(1.75rem, 1.15rem + 2.8vw, 2.75rem)",
  "clamp(1.4rem, 1.02rem + 1.9vw, 2.1rem)",
  "clamp(1.18rem, 0.95rem + 1.15vw, 1.6rem)",
  "clamp(1.02rem, 0.9rem + 0.65vw, 1.3rem)",
] as const;

/** Digits (Latin or Arabic-Indic), with separators and an optional percent sign. */
const NUMBER = /([0-9٠-٩]+(?:[.,٫٬][0-9٠-٩]+)*\s?[%٪]?)/g;

/**
 * Colour the numbers. A discount is read by its number first, so the number is
 * what gets the brand colour — the admin writes plain text and still gets a
 * headline that says "30%" before anything else.
 */
function emphasize(text: string): ReactNode {
  const parts = text.split(NUMBER);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="text-brand">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** The note in the visitor's language, or the other one when theirs is blank. */
export function noteFor(note: HomeNote, lang: Lang): { text: string; dir: "rtl" | "ltr" } {
  const ar = note.ar.trim();
  const en = note.en.trim();
  if (lang === "en" && en) return { text: en, dir: "ltr" };
  if (ar) return { text: ar, dir: "rtl" };
  return { text: en, dir: "ltr" };
}

/**
 * The message card itself — shared by the home page and the editor's preview,
 * so what the admin previews is exactly what shoppers get.
 */
export function HomeNoteCard({
  text,
  dir,
  festive,
  placeholder,
  actions,
}: {
  text: string;
  dir: "rtl" | "ltr";
  /** a season is on: icy tint and a candy-cane edge */
  festive: boolean;
  /** shown, muted, when text is empty (the editor's preview) */
  placeholder?: string;
  actions?: ReactNode;
}) {
  const empty = !text.trim();
  const layout = layoutNote(empty ? (placeholder ?? "") : text);
  const { headline, body } = layout;
  // A placeholder is a hint, not a headline: it never sets larger than medium.
  const tier = empty ? 2 : layout.tier;

  return (
    <div
      className={`relative overflow-hidden rounded-3xl border bg-surface card-shadow ${
        festive ? "border-accent-2-line" : "border-line-2"
      }`}
    >
      {festive && (
        <div aria-hidden="true" className="candy-stripe absolute inset-x-0 top-0 h-1.5 opacity-80" />
      )}
      {/* A soft light from above, in the season's colour or the brand's. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(85% 130% at 50% -15%, ${
            festive ? "var(--accent-2-soft)" : "var(--brand-soft)"
          }, transparent 70%)`,
        }}
      />

      <div dir={dir} className="relative px-6 pb-7 pt-8 text-center sm:px-12 sm:pb-9 sm:pt-10">
        {/* Ornament: a hairline, the season's mark, a hairline. */}
        <div
          aria-hidden="true"
          className={`mx-auto mb-3 flex items-center justify-center gap-2.5 ${
            festive ? "text-accent-2" : "text-brand"
          }`}
        >
          <span className="h-px w-8 bg-current opacity-30" />
          {festive ? <Snowflake size={16} /> : <Sparkles size={15} />}
          <span className="h-px w-8 bg-current opacity-30" />
        </div>

        <p
          className={`mx-auto max-w-[30ch] text-balance leading-[1.4] ${
            tier <= 1 ? "font-black" : "font-extrabold"
          } ${empty ? "text-ink-3" : "text-ink"}`}
          style={{ fontSize: HEADLINE_SIZE[tier] }}
        >
          {empty ? headline : emphasize(headline)}
        </p>
        {body && (
          <p className="mx-auto mt-2.5 max-w-[52ch] whitespace-pre-line text-pretty text-[13px] font-medium leading-relaxed text-ink-2 sm:text-sm">
            {empty ? body : emphasize(body)}
          </p>
        )}
      </div>

      {actions}
    </div>
  );
}

