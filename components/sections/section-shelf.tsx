"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { RowArrows } from "@/components/ui/row-arrows";
import { SectionTitle } from "@/components/ui/section-title";
import { useScrollEdges } from "@/lib/use-scroll-edges";
import { sectionHref, type SectionCover } from "@/lib/sections";
import type { CategoryGroup } from "@/lib/products";
import type { DictKey } from "@/lib/i18n";

type CSSVars = React.CSSProperties & Record<string, string | number>;

const GROUPS: { id: CategoryGroup; key: DictKey; accent: string }[] = [
  { id: "type", key: "section.byType", accent: "var(--brand)" },
  { id: "theme", key: "section.byTheme", accent: "var(--accent-2)" },
];

/**
 * The shop's sections as covers standing on a shelf — "rofoof" means shelves.
 * One row at a time: by what a thing is, or by what it is about, with a switch
 * between the two that sets the new covers down one after another. Every cover
 * is the same size and frame, whatever the picture in it; the picture is the
 * admin's (Dashboard → Storefront) or the section's best seller.
 */
export function SectionShelf({
  covers,
  titleKey = "section.strip",
  start = "type",
  exclude,
}: {
  covers: SectionCover[];
  titleKey?: DictKey;
  /** which row to open on */
  start?: CategoryGroup;
  /** the section being viewed, which needn't offer itself */
  exclude?: string;
}) {
  const { t, lang, categories, sectionStyles } = useCatalog();
  const rowRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<CategoryGroup>(start);

  const rows = useMemo(() => {
    const byCode = new Map(categories.map((c) => [c.code, c]));
    const out: Record<CategoryGroup, { code: string; name: string; image: string; count: number }[]> = {
      type: [],
      theme: [],
    };
    for (const { code, image, count } of covers) {
      const category = byCode.get(code);
      if (!category || code === exclude) continue;
      out[category.group === "type" ? "type" : "theme"].push({
        code,
        count,
        name: lang === "ar" ? category.nameAr : category.nameEn || category.nameAr,
        image: sectionStyles[code]?.coverUrl || image,
      });
    }
    return out;
  }, [covers, categories, sectionStyles, lang, exclude]);

  const both = rows.type.length > 0 && rows.theme.length > 0;
  const group = rows[picked].length > 0 ? picked : picked === "type" ? "theme" : "type";
  const { more, go } = useScrollEdges(rowRef, group);
  if (rows[group].length === 0) return null;
  const accent = GROUPS.find((g) => g.id === group)!.accent;

  return (
    <section className="mt-9" style={{ "--c": accent } as CSSVars}>
      <SectionTitle titleKey={titleKey} viewAllHref="/store" />

      {both && (
        <div role="tablist" className="relative mx-auto grid max-w-sm grid-cols-2 rounded-2xl border border-line-2 bg-surface-2 p-1 sm:ms-0">
          <span
            aria-hidden="true"
            className="absolute inset-y-1 start-1 w-[calc(50%-0.25rem)] rounded-xl bg-[var(--c)] transition duration-[var(--dur-base)] ease-[var(--ease-move)]"
            style={{ transform: group === "theme" ? `translateX(${lang === "ar" ? "-" : ""}100%)` : "none" }}
          />
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              role="tab"
              aria-selected={g.id === group}
              onClick={() => setPicked(g.id)}
              className={`tap relative h-10 rounded-xl text-[13px] font-extrabold transition ${
                g.id === group ? "text-white" : "text-ink-2 hover:text-ink"
              }`}
            >
              {t(g.key)}
            </button>
          ))}
        </div>
      )}

      <div className="relative -mx-4 mt-2 sm:-mx-6 md:mx-0">
        <div ref={rowRef} key={group} className="no-scrollbar snap-x scroll-px-4 overflow-x-auto pb-2 pt-4 sm:scroll-px-6">
          <div className="sections-shelf relative w-max min-w-full px-4 sm:px-6">
            <span aria-hidden="true" className="shelf-board absolute inset-x-0 md:rounded-b-lg" />
            <div className="shelf-in flex gap-3.5 sm:gap-5">
              {rows[group].map((s, i) => (
                <Link
                  key={s.code}
                  href={sectionHref(s.code)}
                  style={{ "--i": Math.min(i, 8) } as CSSVars}
                  className="shelf-item group relative block shrink-0 snap-start text-center"
                >
                  <span className="shelf-cover relative block overflow-hidden rounded-t-xl border-[3px] border-b-0 border-white bg-surface-2 dark:border-zinc-200">
                    <RetryImage
                      src={s.image}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 108px, (max-width: 1024px) 128px, 152px"
                      className="object-cover"
                    />
                  </span>
                  <span className="mt-6 block text-pretty text-[12px] font-extrabold leading-tight text-ink transition group-hover:text-[var(--c)] sm:text-[13px]">
                    {s.name}
                  </span>
                  <span className="mt-0.5 block text-[10px] font-semibold tabular-nums text-ink-3 sm:text-[11px]">
                    {t("section.count").replace("{n}", String(s.count))}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
        <RowArrows more={more} go={go} className="max-md:hidden" />
      </div>
    </section>
  );
}
