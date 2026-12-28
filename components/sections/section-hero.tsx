"use client";

import { RetryImage } from "@/components/ui/retry-image";
import { CategoryIcon } from "@/components/ui/category-icon";
import { SnowField, type Look } from "@/components/season/snow-field";
import { SheetPreview } from "@/components/special/pieces";
import { useCatalog } from "@/components/providers/store-provider";
import { Pencil } from "@/components/dashboard/dash-icons";
import type { SectionStyle } from "@/lib/sections";

type CSSVars = React.CSSProperties & Record<string, string>;

const NO_ART: string[] = [];

/** A picture in the shop's white frame, standing on the board. `later`: one a
 *  phone never shows, so it isn't fetched ahead of the rest of the page. */
function Frame({ src, className, later }: { src: string; className: string; later?: boolean }) {
  return (
    <span
      className={`relative block aspect-[3/4] shrink-0 overflow-hidden rounded-t-xl border-[3px] border-b-0 border-white bg-surface-2 shadow-[0_0_18px_-4px_rgb(0_0_0/0.4)] sm:border-4 sm:border-b-0 dark:border-zinc-200 ${className}`}
    >
      <RetryImage src={src} alt="" fill priority={!later} sizes="(max-width: 640px) 112px, 184px" className="object-cover" />
    </span>
  );
}

/**
 * The top of a section's page: its name, and its pictures standing on a shelf.
 *
 * Two pictures are the admin's to set (Dashboard → Storefront, or the pencil
 * here): the wide one behind the words, and the section's own, which also covers
 * it on the home page's shelf. Until then the shelf holds the section's best
 * sellers, and for special orders a printed sticker sheet. Over a wide picture
 * only a cover the admin chose is shown: theirs may be a finished banner.
 *
 * The store is every section at once, so it stands more of them up (`many`).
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
  many,
  accent = "var(--brand)",
  sectionStyle,
  look,
  onEdit,
}: {
  code: string;
  title: string;
  tagline?: string;
  /** a small line under the tagline: "42 products" */
  meta?: string;
  /** product pictures for the shelf; up to three are used, five with `many` */
  art?: string[];
  /** category icon name, when there are no pictures either */
  icon?: string;
  /** stand the printed sheet there instead */
  sheetArt?: boolean;
  many?: boolean;
  accent?: string;
  /** a look being edited, or just saved, over the shop's own */
  sectionStyle?: SectionStyle;
  /** the dashboard's preview: what falls with it */
  look?: Look | null;
  /** admins only: the pencil */
  onEdit?: () => void;
}) {
  const { t, lang, sectionStyles } = useCatalog();
  const style = sectionStyle ?? sectionStyles[code];
  const heading = (lang === "ar" ? style?.titleAr : style?.titleEn || style?.titleAr) || title;
  const line = (lang === "ar" ? style?.taglineAr : style?.taglineEn || style?.taglineAr) || tagline;
  const panel = style?.imageUrl ?? "";
  const cover = style?.coverUrl ?? "";
  const frames = panel
    ? cover
      ? [cover]
      : []
    : [...new Set([cover, ...(sheetArt ? [] : art)])].filter(Boolean).slice(0, many ? 5 : 3);
  const shelf = frames.length > 0 || !panel;

  return (
    <section
      style={{ "--c": accent } as CSSVars}
      className={`relative isolate overflow-hidden rounded-[1.75rem] border border-line-2 card-shadow ${
        panel ? "bg-surface-2 text-white" : "bg-surface text-ink"
      }`}
    >
      {panel ? (
        <>
          <span className="absolute inset-0 -z-20">
            <RetryImage src={panel} alt="" fill sizes="(max-width: 1152px) 100vw, 1152px" priority className="object-cover" />
          </span>
          {/* Words over a photo need a floor to stand on, whatever the photo. */}
          <span aria-hidden="true" className="absolute inset-0 -z-20 bg-[linear-gradient(to_top,rgb(0_0_0/0.75),rgb(0_0_0/0.3)_55%,rgb(0_0_0/0.08))]" />
        </>
      ) : (
        <span aria-hidden="true" className="section-wash absolute inset-0 -z-20" />
      )}

      <SnowField role="hero" look={look} />

      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          className="tap absolute end-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-2 text-[11px] font-bold text-ink-2 shadow-sm transition hover:text-brand"
        >
          <Pencil size={13} />
          {t("section.edit")}
        </button>
      )}

      <div className="flex min-h-52 items-end justify-between gap-4 px-5 pt-8 sm:min-h-72 sm:gap-8 sm:px-10 sm:pt-11">
        <div className={`min-w-0 flex-1 ${panel ? "pb-5 sm:pb-8" : "self-center pb-7 sm:pb-10"}`}>
          <h1 className="text-balance text-[1.7rem] font-black leading-[1.2] sm:text-5xl">{heading}</h1>
          {line && (
            <p className={`mt-2 max-w-md text-pretty text-[13px] font-medium leading-relaxed sm:mt-3 sm:text-[15px] ${panel ? "text-white/85" : "text-ink-2"}`}>
              {line}
            </p>
          )}
          {meta && (
            <p className={`mt-2.5 text-xs font-bold tabular-nums sm:text-sm ${panel ? "text-white/75" : "text-[var(--c)]"}`}>{meta}</p>
          )}
        </div>

        {frames.length > 0 ? (
          // Keyed: other pictures are set down on the shelf, not swapped in place.
          <div key={frames.join("|")} aria-hidden="true" className="hero-frames flex shrink-0 items-end">
            {/* The section's own picture in front; what it sells to either side. */}
            {many ? (
              <>
                {frames[3] && <Frame later src={frames[3]} className="-me-9 hidden w-28 lg:block" />}
                {frames[1] && <Frame src={frames[1]} className="z-[1] -me-4 w-[3.4rem] sm:-me-7 sm:w-28 lg:w-32" />}
                <Frame src={frames[0]} className="z-[2] w-[5.1rem] sm:w-36 lg:w-40" />
                {frames[2] && <Frame src={frames[2]} className="z-[1] -ms-4 w-[3.4rem] sm:-ms-7 sm:w-28 lg:w-32" />}
                {frames[4] && <Frame later src={frames[4]} className="-ms-9 hidden w-28 lg:block" />}
              </>
            ) : (
              <>
                {frames[1] && <Frame src={frames[1]} className="z-0 -me-5 w-[4.9rem] sm:-me-8 sm:w-32" />}
                <Frame src={frames[0]} className="z-10 w-[6.75rem] sm:w-44" />
                {frames[2] && <Frame later src={frames[2]} className="-ms-8 hidden w-32 sm:block" />}
              </>
            )}
          </div>
        ) : (
          !panel && (
            <div aria-hidden="true" className="hero-frames flex shrink-0 items-end">
              {sheetArt ? (
                <span className="block w-28 sm:w-44">
                  <SheetPreview size="large" designs={[]} demo />
                </span>
              ) : (
                <span
                  className="grid h-28 w-24 place-items-center rounded-t-2xl text-white/90 sm:h-44 sm:w-36"
                  style={{ background: "linear-gradient(150deg, var(--c), color-mix(in srgb, #000 30%, var(--c)))" }}
                >
                  <CategoryIcon name={icon ?? "grid"} size={48} />
                </span>
              )}
            </div>
          )
        )}
      </div>
      {shelf && <span aria-hidden="true" className="shelf-board relative z-20" />}
    </section>
  );
}
