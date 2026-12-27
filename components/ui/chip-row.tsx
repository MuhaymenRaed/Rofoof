"use client";

import { useRef } from "react";
import { RowArrows } from "@/components/ui/row-arrows";
import { useScrollEdges } from "@/lib/use-scroll-edges";

export interface Chip {
  code: string;
  label: string;
  count?: number;
}

/**
 * One line of filters that slides under the thumb: "all", then a chip each.
 * Any number can be on at once. Bleeds to the screen's edge on a phone, so a
 * chip cut off at the side says there are more.
 */
export function ChipRow({
  label,
  allLabel,
  chips,
  active,
  onToggle,
  onClear,
}: {
  /** says what the row is about, above it */
  label?: string;
  allLabel: string;
  chips: Chip[];
  active: string[];
  onToggle: (code: string) => void;
  onClear: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { more, go } = useScrollEdges(ref, chips.length);

  const chip = (on: boolean) =>
    `tap inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold transition ${
      on
        ? "border-[var(--c)] bg-[var(--c)] text-white"
        : "border-line bg-surface text-ink-2 hover:border-[var(--c)] hover:text-[var(--c)]"
    }`;

  return (
    <div>
      {label && <p className="mb-2 text-xs font-bold text-ink-2">{label}</p>}
      <div className="relative -mx-4 sm:-mx-6">
        <div ref={ref} role="group" aria-label={label ?? allLabel} className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-1 sm:px-6">
          <button type="button" aria-pressed={active.length === 0} onClick={onClear} className={chip(active.length === 0)}>
            {allLabel}
          </button>
          {chips.map((c) => {
            const on = active.includes(c.code);
            return (
              <button key={c.code} type="button" aria-pressed={on} onClick={() => onToggle(c.code)} className={chip(on)}>
                {c.label}
                {c.count !== undefined && (
                  <span className={`text-[11px] font-semibold tabular-nums ${on ? "text-white/75" : "text-ink-3"}`}>{c.count}</span>
                )}
              </button>
            );
          })}
        </div>
        <RowArrows more={more} go={go} className="max-md:hidden" />
      </div>
    </div>
  );
}
