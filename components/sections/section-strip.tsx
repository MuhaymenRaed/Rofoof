"use client";

import Link from "next/link";
import { useCatalog } from "@/components/providers/store-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { SectionTitle } from "@/components/ui/section-title";
import { BroochPiece, MedalPiece, PosterPiece, StickerPiece } from "@/components/special/pieces";
import { Sparkles } from "@/components/icons";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { SECTION_PIECE, SPECIAL_SECTION, sectionHref, type SectionCover } from "@/lib/sections";

/** One section's picture. Product types are drawn as the thing itself (a cut
 *  sticker, a pin, a key-ring, a hung print); themes are a plain tile. */
function Tile({ code, image, chosen }: { code: string; image: string; chosen: boolean }) {
  const piece = chosen ? undefined : SECTION_PIECE[code];
  if (piece === "sticker") return <span className="block w-[88%] -rotate-3"><StickerPiece src={image} remote /></span>;
  if (piece === "brooch") return <span className="block w-[90%]"><BroochPiece src={image} remote /></span>;
  if (piece === "medal") return <span className="block w-[78%]"><MedalPiece src={image} size="large" remote /></span>;
  if (piece === "poster") return <span className="block w-[70%] rotate-2"><PosterPiece src={image} remote /></span>;
  return (
    <span className="relative block aspect-square w-[92%] overflow-hidden rounded-2xl border border-line-2 bg-surface-2">
      <RetryImage src={image} alt="" fill sizes="120px" className="object-cover" />
    </span>
  );
}

/**
 * Every section of the shop, one tap from the home page: special orders first,
 * then the product types and themes, each opening its own page. A row that
 * scrolls under the thumb on a phone, a grid where there is room for one.
 */
export function SectionStrip({ covers }: { covers: SectionCover[] }) {
  const { t, lang, categories, sectionStyles } = useCatalog();
  const names = new Map(categories.map((c) => [c.code, lang === "ar" ? c.nameAr : c.nameEn || c.nameAr]));

  const cell =
    "tap group flex w-[5.25rem] shrink-0 snap-start flex-col items-center gap-2 text-center md:w-auto";
  const art =
    "grid aspect-square w-full place-items-center transition-transform duration-300 group-hover:-translate-y-0.5";
  const label = "line-clamp-2 text-[11px] font-bold leading-snug text-ink-2 transition group-hover:text-brand";

  return (
    <section className="reveal mt-9">
      <SectionTitle titleKey="section.strip" viewAllHref="/store" />
      {/* Bleeds to the screen's edge on a phone, so a tile cut off at the side
          says there is more to scroll to. */}
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 pt-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-8 md:gap-x-4 md:gap-y-5 md:overflow-visible md:px-0">
        <Link href={sectionHref(SPECIAL_SECTION)} className={cell}>
          <span className={art}>
            <span
              className="grid aspect-square w-[92%] place-items-center rounded-2xl text-white"
              style={{
                background: `linear-gradient(150deg, ${CUSTOM_ORDER_COLOR}, color-mix(in srgb, #000 24%, ${CUSTOM_ORDER_COLOR}))`,
              }}
            >
              <Sparkles size={28} />
            </span>
          </span>
          <span className={label}>{t("special.page.title")}</span>
        </Link>
        {covers.map(({ code, image }) => {
          const chosen = sectionStyles[code]?.imageUrl;
          return (
            <Link key={code} href={sectionHref(code)} className={cell}>
              <span className={art}>
                <Tile code={code} image={chosen || image} chosen={!!chosen} />
              </span>
              <span className={label}>{names.get(code) ?? code}</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
