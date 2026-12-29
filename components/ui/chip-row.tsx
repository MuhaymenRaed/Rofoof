"use client";

import { startTransition, useEffect, useLayoutEffect, useOptimistic, useRef, useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { RowArrows } from "@/components/ui/row-arrows";
import { Check, Plus } from "@/components/icons";
import { useScrollEdges } from "@/lib/use-scroll-edges";
import type { Chip, Picked } from "@/lib/filters";

const ON = "border-[var(--c)] bg-[var(--c)] text-[var(--c-ink,#fff)]";
const OFF = "border-line bg-surface text-ink-2 hover:border-[var(--c)] hover:text-[var(--c)]";

/** Brings the first chip that is on to the middle of its row, if it is out of sight. */
function slideToChosen(row: HTMLElement | null) {
  const on = row?.querySelector("[data-on]");
  if (!row || !on) return;
  const [r, c] = [row.getBoundingClientRect(), on.getBoundingClientRect()];
  if (c.left < r.left || c.right > r.right) row.scrollLeft += (c.left + c.right - r.left - r.right) / 2;
}

/**
 * One line of filters that slides under the thumb: "all", then a chip each.
 * Any number can be on at once. Bleeds to the screen's edge on a phone, so a
 * chip cut off at the side says there are more.
 *
 * A chip with parts (games: Resident Evil, Minecraft…) carries a "+" that drops
 * a list of them. `--c` is the row's colour and `--c-ink` the text on it.
 */
export function ChipRow({
  label,
  allLabel,
  partsLabel = "",
  chips,
  active,
  onToggle,
  onClear,
  onPart,
  onWhole,
  onList,
  style,
}: {
  /** says what the row is about, above it */
  label?: string;
  allLabel: string;
  /** names the "+" for a screen reader */
  partsLabel?: string;
  chips: Chip[];
  /** the codes that are on, chips' and parts' alike */
  active: string[];
  onToggle: (code: string) => void;
  onClear: () => void;
  onPart?: (code: string) => void;
  /** "all" in a chip's own list */
  onWhole?: (chip: string) => void;
  /** a chip's list has opened, with these parts in it */
  onList?: (parts: string[]) => void;
  style?: React.CSSProperties;
}) {
  const { dir } = useCatalog();
  const boxRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  /** the chip whose list is open, and where it is on screen */
  const anchor = useRef<HTMLElement | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);
  const { more, go } = useScrollEdges(rowRef, chips.length);
  const open = chips.find((c) => c.code === openFor && c.parts?.length);

  // Opened with one already on, by a link or the back button: slide to it.
  useLayoutEffect(() => slideToChosen(rowRef.current), []);
  // The other language turns the row around, back to its start. The provider
  // only turns the page once this has run, so it waits for the next frame.
  useEffect(() => {
    const frame = requestAnimationFrame(() => slideToChosen(rowRef.current));
    return () => cancelAnimationFrame(frame);
  }, [dir]);

  // The list hangs under its chip but outside the row, which would cut it off;
  // so it is put there by hand, and moved along when the row slides.
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const [box, list, chip] = [boxRef.current, listRef.current, anchor.current];
      if (!box || !list || !chip) return;
      const [b, c] = [box.getBoundingClientRect(), chip.getBoundingClientRect()];
      const from = getComputedStyle(box).direction === "rtl" ? b.right - c.right : c.left - b.left;
      list.style.insetInlineStart = `${Math.max(16, Math.min(from, b.width - list.offsetWidth - 16))}px`;
    };
    place();
    const row = rowRef.current;
    row?.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      row?.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  useEffect(() => {
    if (!openFor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenFor(null);
      anchor.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus();
    };
    // The header and the tab bar are above the layer that closes the list.
    const onPress = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpenFor(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [openFor]);

  function toggleList(code: string, e: React.MouseEvent<HTMLElement>) {
    anchor.current = e.currentTarget.parentElement;
    const opening = openFor !== code;
    setOpenFor(opening ? code : null);
    if (!opening) return;
    onList?.(chips.find((c) => c.code === code)?.parts?.map((s) => s.code) ?? []);
    const byKeyboard = e.detail === 0;
    requestAnimationFrame(() => {
      const list = listRef.current;
      // Opened from the keyboard: the list isn't next in line after the "+".
      if (byKeyboard) list?.querySelector("button")?.focus({ preventScroll: true });
      // Low on a phone it would hang behind the tab bar (see its scroll margin).
      const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      list?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    });
  }

  const chipText = "tap inline-flex items-center gap-1.5 text-[13px] font-bold";
  /** The name and how many it finds, standing on one line. */
  const counted = (c: Chip, on: boolean) => (
    <span className="inline-flex items-baseline gap-1.5">
      {c.label}
      {c.count !== undefined && (
        <span className={`text-[11px] font-semibold tabular-nums ${on ? "opacity-75" : "text-ink-3"}`}>{c.count}</span>
      )}
    </span>
  );

  return (
    <div style={style}>
      {label && <p className="mb-1.5 text-xs font-bold text-ink-2">{label}</p>}
      <div ref={boxRef} className={`relative -mx-4 sm:-mx-6 ${open ? "z-30" : ""}`}>
        {open && (
          // Anywhere else closes the list, without also pressing what is there.
          <button
            type="button"
            aria-hidden="true"
            tabIndex={-1}
            onClick={() => setOpenFor(null)}
            className="fixed inset-0 cursor-default"
          />
        )}
        <div
          ref={rowRef}
          role="group"
          aria-label={label ?? allLabel}
          className="no-scrollbar relative flex gap-2 overflow-x-auto px-4 py-1 sm:px-6"
        >
          <button
            type="button"
            aria-pressed={active.length === 0}
            onClick={onClear}
            className={`${chipText} h-10 shrink-0 rounded-full border px-4 transition ${active.length === 0 ? ON : OFF}`}
          >
            {allLabel}
          </button>
          {chips.map((c) => {
            const picked = (c.parts ?? []).filter((s) => active.includes(s.code));
            const on = active.includes(c.code) || picked.length > 0;
            if (!c.parts?.length) {
              return (
                <button
                  key={c.code}
                  type="button"
                  data-on={on || undefined}
                  aria-pressed={on}
                  onClick={() => onToggle(c.code)}
                  className={`${chipText} h-10 shrink-0 rounded-full border px-4 transition ${on ? ON : OFF}`}
                >
                  {counted(c, on)}
                </button>
              );
            }
            const isOpen = open?.code === c.code;
            return (
              <span
                key={c.code}
                data-on={on || undefined}
                className={`flex h-10 shrink-0 items-stretch overflow-hidden rounded-full border transition ${on ? ON : isOpen ? "border-[var(--c)] bg-surface text-[var(--c)]" : OFF}`}
              >
                <button type="button" aria-pressed={on} onClick={() => onToggle(c.code)} className={`${chipText} pe-2.5 ps-4`}>
                  {picked.length > 0 ? (
                    <>
                      {c.label}
                      <span className="max-w-28 truncate rounded-full bg-[color-mix(in_srgb,currentColor_22%,transparent)] px-2 py-0.5 text-[10px]">
                        {picked.length === 1 ? picked[0].label : picked.length}
                      </span>
                    </>
                  ) : (
                    counted(c, on)
                  )}
                </button>
                <button
                  type="button"
                  aria-label={`${partsLabel}: ${c.label}`}
                  aria-expanded={isOpen}
                  onClick={(e) => toggleList(c.code, e)}
                  className="tap grid w-10 place-items-center border-s border-[color-mix(in_srgb,currentColor_22%,transparent)] pe-0.5"
                >
                  <Plus size={15} className={`transition-transform duration-200 ${isOpen ? "rotate-45" : ""}`} />
                </button>
              </span>
            );
          })}
        </div>
        <RowArrows more={more} go={go} className="max-md:hidden" />

        {open && (
          <div
            ref={listRef}
            role="group"
            aria-label={`${partsLabel}: ${open.label}`}
            className="absolute top-full z-10 mt-1.5 max-h-[min(18rem,45dvh)] w-60 max-w-[calc(100vw-2rem)] origin-top animate-pop scroll-mb-[calc(var(--tabbar-gap)+var(--tabbar-h)+var(--tabbar-lift)+5.5rem)] overflow-y-auto overscroll-contain rounded-2xl border border-line-2 bg-surface p-1.5 shadow-2xl md:scroll-mb-6"
          >
            <Part
              label={allLabel}
              count={open.count}
              on={active.includes(open.code) && !open.parts!.some((s) => active.includes(s.code))}
              onClick={() => onWhole?.(open.code)}
            />
            {open.parts!.map((s) => (
              <Part key={s.code} label={s.label} count={s.count} on={active.includes(s.code)} onClick={() => onPart?.(s.code)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Shows a press on the chips at once, while the page follows: it has a grid of
 * products to draw again, which takes a weak phone a moment. Presses made in the
 * meantime add to what the chips say, not to what the page still shows.
 */
export function QuickPicks({
  picked,
  onPick,
  children,
}: {
  picked: Picked;
  onPick: (next: Picked) => void;
  children: (shown: Picked, pick: (next: Picked) => void) => React.ReactNode;
}) {
  const [shown, show] = useOptimistic(picked);
  return children(shown, (next) =>
    startTransition(() => {
      show(next);
      onPick(next);
    }),
  );
}

/** One line of a chip's list. */
function Part({ label, count, on, onClick }: { label: string; count?: number; on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`tap flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-[13px] font-bold transition ${
        on
          ? "bg-[color-mix(in_srgb,var(--c)_12%,transparent)] text-[var(--c)]"
          : "text-ink-2 hover:bg-surface-2 hover:text-ink"
      }`}
    >
      <span
        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition ${on ? ON : "border-line text-transparent"}`}
      >
        <Check size={13} />
      </span>
      <span className="flex min-w-0 flex-1 items-baseline justify-between gap-2">
        {label}
        {count !== undefined && <span className="text-[11px] font-semibold tabular-nums text-ink-3">{count}</span>}
      </span>
    </button>
  );
}
