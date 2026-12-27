"use client";

import { RetryImage } from "@/components/ui/retry-image";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SnowField, type Look } from "@/components/season/snow-field";
import { SheetPreview, StickerPiece } from "@/components/special/pieces";
import { useCatalog } from "@/components/providers/store-provider";
import type { SectionStyle } from "@/lib/sections";

type CSSVars = React.CSSProperties & Record<string, string>;

const NO_ART: string[] = [];

/** Where the three cut-outs of the built-in banner lie, like stickers dropped
 *  on a table. Percentages of the art's half, so they keep their arrangement. */
const SCATTER = [
  "end-[4%] top-[9%] rotate-6",
  "start-[4%] top-[31%] -rotate-[8deg]",
  "end-[16%] -bottom-[4%] rotate-[14deg]",
];

/**
 * The banner a section opens with: the admin's image and words when they've
 * set them (Dashboard → Storefront), and a built-in one drawn from the shop's
 * own products until then — a printed sticker sheet for special orders, the
 * section's best sellers as cut stickers for the rest.
 *
 * Whatever falls on the page falls here too, behind the words and over the
 * picture (SnowField's hero layer), so an image never hides it.
 */
export function SectionHero({
  code,
  title,
  tagline,
  meta,
  icon,
  art = NO_ART,
  sheetArt,
  accent = "var(--brand)",
  sectionStyle,
  look,
  children,
}: {
  code: string;
  title: string;
  tagline?: string;
  /** a small line under the tagline: "42 products" */
  meta?: string;
  /** product pictures for the built-in banner; up to three are used */
  art?: string[];
  /** category icon name, when there are no pictures either */
  icon?: string;
  /** draw the printed sheet instead */
  sheetArt?: boolean;
  accent?: string;
  /** the dashboard's preview: a look being edited, and what falls with it */
  sectionStyle?: SectionStyle;
  look?: Look | null;
  children?: React.ReactNode;
}) {
  const { lang, sectionStyles } = useCatalog();
  const style = sectionStyle ?? sectionStyles[code];
  const heading = (lang === "ar" ? style?.titleAr : style?.titleEn || style?.titleAr) || title;
  const line = (lang === "ar" ? style?.taglineAr : style?.taglineEn || style?.taglineAr) || tagline;
  const image = style?.imageUrl ?? "";

  return (
    <section
      style={{ "--c": accent } as CSSVars}
      className={`relative isolate flex min-h-52 flex-col justify-end overflow-hidden rounded-3xl border border-line-2 p-6 card-shadow sm:min-h-64 sm:p-9 ${
        image ? "text-white" : "bg-surface text-ink"
      }`}
    >
      {image ? (
        <>
          <span className="absolute inset-0 -z-20">
            <RetryImage src={image} alt="" fill sizes="(max-width: 1152px) 100vw, 1152px" priority className="object-cover" />
          </span>
          {/* Words over a photo need a floor to stand on, whatever the photo. */}
          <span aria-hidden="true" className="absolute inset-0 -z-20 bg-[linear-gradient(to_top,rgb(0_0_0/0.72),rgb(0_0_0/0.28)_45%,rgb(0_0_0/0.05))]" />
        </>
      ) : (
        <>
          <span
            aria-hidden="true"
            className="absolute inset-0 -z-20"
            style={{
              background:
                "radial-gradient(75% 110% at 100% 0%, color-mix(in srgb, var(--c) 24%, transparent), transparent 65%), radial-gradient(60% 90% at 0% 100%, color-mix(in srgb, var(--c) 12%, transparent), transparent 60%)",
            }}
          />
          {!sheetArt && art.length > 0 ? (
            <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-0 -z-20 block w-[42%] max-w-[21rem]">
              {art.slice(0, SCATTER.length).map((src, i) => (
                <span key={src} className={`absolute block w-[56%] ${SCATTER[i]}`}>
                  <StickerPiece src={src} remote sizes="(max-width: 640px) 90px, 190px" />
                </span>
              ))}
            </span>
          ) : (
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-10 end-3 -z-20 w-32 rotate-6 sm:end-10 sm:w-44 rtl:-rotate-6">
              {sheetArt ? (
                <SheetPreview size="large" designs={[]} />
              ) : (
                <span
                  className="grid aspect-square place-items-center rounded-[2.5rem] text-white/90"
                  style={{ background: "linear-gradient(150deg, var(--c), color-mix(in srgb, #000 30%, var(--c)))" }}
                >
                  <CategoryIcon name={icon ?? "grid"} size={72} />
                </span>
              )}
            </span>
          )}
        </>
      )}

      <SnowField role="hero" look={look} />

      <div className={image ? "" : "max-w-[58%] sm:max-w-md"}>
        <h1 className="text-balance text-2xl font-black leading-tight sm:text-4xl">{heading}</h1>
        {line && (
          <p className={`mt-2 max-w-xl text-pretty text-[13px] font-medium leading-relaxed sm:text-sm ${image ? "text-white/85" : "text-ink-2"}`}>
            {line}
          </p>
        )}
        {meta && (
          <p className={`mt-2 text-[11px] font-bold ${image ? "text-white/70" : "text-ink-3"}`}>{meta}</p>
        )}
      </div>
      {children}
    </section>
  );
}
