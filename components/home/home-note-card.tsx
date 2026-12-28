"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { Snowflake } from "@/components/icons";
import { layoutNote, type HomeNote, type NoteStyle } from "@/lib/seasons";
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
 * what stands out — the admin writes plain text and still gets a headline that
 * says "30%" before anything else.
 */
function emphasize(text: string, className: string): ReactNode {
  const parts = text.split(NUMBER);
  if (parts.length === 1) return text;
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className={className}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

/** The note in the visitor's language, or the other one when theirs is blank. */
export function noteFor(note: Pick<HomeNote, "ar" | "en">, lang: Lang): { text: string; dir: "rtl" | "ltr" } {
  const ar = note.ar.trim();
  const en = note.en.trim();
  if (lang === "en" && en) return { text: en, dir: "ltr" };
  if (ar) return { text: ar, dir: "rtl" };
  return { text: en, dir: "ltr" };
}

/**
 * The message card itself — shared by the home page and the editor's preview,
 * so what the admin previews is exactly what shoppers get.
 *
 * Two looks, the admin's to choose: the shop's own (its red, its girl standing
 * on the shelf beside the words) and the Christmas one (frost, candy stripe, a
 * snowflake).
 */
export function HomeNoteCard({
  text,
  dir,
  look,
  placeholder,
  actions,
}: {
  text: string;
  dir: "rtl" | "ltr";
  look: NoteStyle;
  /** shown, muted, when text is empty (the editor's preview) */
  placeholder?: string;
  actions?: ReactNode;
}) {
  const empty = !text.trim();
  const layout = layoutNote(empty ? (placeholder ?? "") : text);
  const { headline, body } = layout;
  // A placeholder is a hint, not a headline: it never sets larger than medium.
  const tier = empty ? 2 : layout.tier;
  const weight = tier <= 1 ? "font-black" : "font-extrabold";

  if (look === "rofoof") {
    return (
      <div className="relative overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#e8321a,#bf220f)] text-white card-shadow">
        <div dir={dir} className="flex items-end gap-4 px-5 pt-6 sm:gap-8 sm:px-10 sm:pt-8">
          <Image
            src="/logo.png"
            alt=""
            width={132}
            height={132}
            className="-mb-1 w-[5.25rem] shrink-0 brightness-0 invert sm:w-[8.25rem]"
          />
          <div className={`min-w-0 flex-1 self-center pb-6 text-start sm:pb-8 ${empty ? "opacity-75" : ""}`}>
            <p className={`max-w-[30ch] text-balance leading-[1.4] ${weight}`} style={{ fontSize: HEADLINE_SIZE[tier] }}>
              {emphasize(headline, "text-[#ffdf5e]")}
            </p>
            {body && (
              <p className="mt-2 max-w-[52ch] whitespace-pre-line text-pretty text-[13px] font-semibold leading-relaxed text-white/90 sm:text-sm">
                {emphasize(body, "text-[#ffdf5e]")}
              </p>
            )}
          </div>
        </div>
        <span aria-hidden="true" className="shelf-board" style={{ "--c": "#7d1607" } as CSSProperties} />
        {actions}
      </div>
    );
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-accent-2-line bg-surface card-shadow">
      <div aria-hidden="true" className="candy-stripe absolute inset-x-0 top-0 h-1.5 opacity-80" />
      {/* A soft, frosty light from above. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(85%_130%_at_50%_-15%,var(--accent-2-soft),transparent_70%)]"
      />

      <div dir={dir} className="relative px-6 pb-7 pt-8 text-center sm:px-12 sm:pb-9 sm:pt-10">
        {/* Ornament: a hairline, the season's mark, a hairline. */}
        <div aria-hidden="true" className="mx-auto mb-3 flex items-center justify-center gap-2.5 text-accent-2">
          <span className="h-px w-8 bg-current opacity-30" />
          <Snowflake size={16} />
          <span className="h-px w-8 bg-current opacity-30" />
        </div>

        <p
          className={`mx-auto max-w-[30ch] text-balance leading-[1.4] ${weight} ${empty ? "text-ink-3" : "text-ink"}`}
          style={{ fontSize: HEADLINE_SIZE[tier] }}
        >
          {empty ? headline : emphasize(headline, "text-brand")}
        </p>
        {body && (
          <p className="mx-auto mt-2.5 max-w-[52ch] whitespace-pre-line text-pretty text-[13px] font-medium leading-relaxed text-ink-2 sm:text-sm">
            {empty ? body : emphasize(body, "text-brand")}
          </p>
        )}
      </div>

      {actions}
    </div>
  );
}

