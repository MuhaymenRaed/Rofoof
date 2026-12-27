"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { ChevronEnd } from "@/components/icons";

/**
 * The arrows of a row that scrolls sideways, one on each edge, shown only on
 * the side that has more (see useScrollEdges). Each stands on a fade, so what
 * runs under it reads as carrying on rather than as cut off. The row's own box
 * has to be `relative`; `fade` is the colour behind the row.
 */
export function RowArrows({
  more,
  go,
  fade = "var(--bg)",
  className = "",
}: {
  more: { start: boolean; end: boolean };
  go: (to: "start" | "end") => void;
  fade?: string;
  className?: string;
}) {
  const { t, lang } = useCatalog();
  const rtl = lang === "ar";
  return (["start", "end"] as const).map((side) => {
    // CSS gradients have no logical directions: the start edge is the right one
    // in Arabic.
    const towards = (side === "start") === rtl ? "left" : "right";
    return (
      <span
        key={side}
        className={`pointer-events-none absolute inset-y-0 z-10 flex w-14 items-center transition-opacity duration-200 ${
          side === "start" ? "start-0 justify-start" : "end-0 justify-end"
        } ${more[side] ? "" : "opacity-0"} ${className}`}
        style={{ background: `linear-gradient(to ${towards}, ${fade} 25%, transparent)` }}
      >
        <button
          type="button"
          onClick={() => go(side)}
          disabled={!more[side]}
          aria-label={t(side === "start" ? "aria.prev" : "aria.next")}
          className={`tap grid h-9 w-9 place-items-center rounded-full border border-line bg-surface text-ink-2 shadow-md transition hover:border-brand hover:text-brand ${
            more[side] ? "pointer-events-auto" : ""
          }`}
        >
          <ChevronEnd size={17} className={side === "end" ? "ltr:rotate-180" : "rtl:rotate-180"} />
        </button>
      </span>
    );
  });
}
