"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { DISC_PARTS, DISC_PART_KEY, designMark, designPictures, type SpecialDesign } from "@/lib/special";

/**
 * The disc medals of a placed order, each in a box of its own: its front, its back
 * and its disc side by side under their names, and how many of it to make. Shared
 * by the customer's order and the admin's board, so both read the same thing.
 */
export function DiscSet({
  designs,
  picture,
}: {
  designs: SpecialDesign[];
  /** one picture, filling the square it is given: a button here, a link there */
  picture: (url: string, label: string) => React.ReactNode;
}) {
  const { t } = useCatalog();
  return (
    // Two beside each other where the box they are in is wide enough for it.
    <div className="@container" style={{ "--c": CUSTOM_ORDER_COLOR } as React.CSSProperties}>
      <ul className="grid gap-2.5 @lg:grid-cols-2">
        {designs.map((d, i) => {
          const pictures = new Map(designPictures(d).map((p) => [p.part, p.url]));
          const name = `${t("special.disc.medal")}${designs.length > 1 ? ` ${i + 1}` : ""}`;
          return (
            <li key={i} className="overflow-hidden rounded-xl border border-line-2 bg-surface">
              <p className="flex items-center justify-between gap-3 border-b border-line-2 bg-surface-2/60 px-3 py-2 text-[12px] font-extrabold text-ink">
                {name}
                <span className="rounded-full bg-[var(--c)] px-2.5 py-0.5 text-[11px] font-black tabular-nums text-white">
                  {designMark("disc", d, t)}
                </span>
              </p>
              <div className="grid grid-cols-3 gap-2.5 p-3">
                {DISC_PARTS.map((part) => {
                  const url = pictures.get(part);
                  const label = t(DISC_PART_KEY[part]);
                  return (
                    <figure key={part} className="min-w-0 text-center">
                      {url ? (
                        <div className="relative aspect-square overflow-hidden rounded-lg border border-line-2 bg-surface-2">
                          {picture(url, `${name}: ${label}`)}
                        </div>
                      ) : (
                        // Said, not left empty: whoever makes it shouldn't have to
                        // wonder whether a picture went missing.
                        <div className="grid aspect-square place-items-center rounded-lg border border-dashed border-line px-1 text-[11px] font-semibold leading-snug text-ink-3">
                          {t("special.disc.none")}
                        </div>
                      )}
                      <figcaption className="mt-1.5 text-[11px] font-bold text-ink-2">{label}</figcaption>
                    </figure>
                  );
                })}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
