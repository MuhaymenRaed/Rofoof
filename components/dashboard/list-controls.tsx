"use client";

import { useEffect, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { ChevronDown, Undo } from "@/components/icons";

/** How many rows a long dashboard list shows before "Show all". */
export const LIST_PREVIEW = 5;

/**
 * A long list that shows its first few rows until asked for the rest.
 *
 * Collapsing scrolls the list's own section (`sectionRef`) back into view when
 * it has gone above the screen — otherwise the admin is left staring at
 * whatever sat a hundred rows further down the page.
 */
export function useCollapsible<T>(
  items: T[],
  sectionRef: RefObject<HTMLElement | null>,
  limit = LIST_PREVIEW,
) {
  const [expanded, setExpanded] = useState(false);
  const canCollapse = items.length > limit;

  function collapse() {
    setExpanded(false);
    const el = sectionRef.current;
    if (el && el.getBoundingClientRect().top < 0) {
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
    }
  }

  return {
    limit,
    expanded,
    canCollapse,
    visible: expanded || !canCollapse ? items : items.slice(0, limit),
    hiddenCount: Math.max(0, items.length - limit),
    expand: () => setExpanded(true),
    collapse,
  };
}

export type Collapsible = ReturnType<typeof useCollapsible>;

/**
 * Props for a row past the preview: it rises in with a short stagger, capped so
 * a list of a hundred doesn't keep the last row waiting. Transform and opacity
 * only, like every other entrance on the site.
 */
export function revealedRow(
  c: Pick<Collapsible, "limit">,
  index: number,
): { className?: string; style?: CSSProperties } {
  if (index < c.limit) return {};
  return {
    className: "animate-rise",
    style: { animationDelay: `${Math.min(index - c.limit, 8) * 35}ms` },
  };
}

/**
 * The list's foot: "Show all (+N)" while collapsed; while expanded, a
 * "Collapse" pill that STICKS to the bottom of the screen for as long as the
 * list is in view, so it is one tap away from anywhere in the list rather than
 * at the end of it. On phones it rides above the tab bar.
 */
export function ListMore({
  c,
  showAll,
  collapseLabel,
}: {
  c: Collapsible;
  showAll: string;
  collapseLabel: string;
}) {
  if (!c.canCollapse) return null;

  if (!c.expanded) {
    return (
      <div className="border-t border-line-2 p-2.5">
        <button
          type="button"
          onClick={c.expand}
          aria-expanded={false}
          className="tap flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-ink-2 transition hover:bg-surface-2 hover:text-brand"
        >
          {showAll}
          <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-black tabular-nums text-ink-3">
            +{c.hiddenCount}
          </span>
          <ChevronDown size={14} />
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-none sticky bottom-[calc(var(--tabbar-gap)+var(--tabbar-h)+0.75rem)] z-10 flex justify-center py-3 md:bottom-5">
      <button
        type="button"
        onClick={c.collapse}
        aria-expanded
        className="tap pointer-events-auto inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-xs font-bold text-surface shadow-[0_10px_24px_-10px_rgb(0_0_0/0.5)] transition hover:opacity-90"
      >
        <ChevronDown size={14} className="rotate-180" />
        {collapseLabel}
      </button>
    </div>
  );
}

/**
 * A destructive bulk action behind a second tap: the first arms it (it turns
 * red and says what it is about to do), the second runs it. Disarms itself
 * after a few seconds, so a stray tap can't be confirmed by a later one.
 */
export function ConfirmButton({
  icon,
  label,
  confirmLabel,
  onConfirm,
  disabled,
}: {
  icon: ReactNode;
  label: string;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(id);
  }, [armed]);

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (!armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        onConfirm();
      }}
      onBlur={() => setArmed(false)}
      className={`tap inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition disabled:opacity-50 ${
        armed
          ? "border-red-500 bg-red-500 text-white"
          : "border-line text-ink-2 hover:border-red-500/60 hover:text-red-500"
      }`}
    >
      {icon}
      {armed ? confirmLabel : label}
    </button>
  );
}

/**
 * "Stopped 12 offers — Undo". Stays a dozen seconds, long enough to notice a
 * mistake, then gets out of the way.
 */
export function UndoBar({
  message,
  undoLabel,
  onUndo,
  onDismiss,
  pending,
}: {
  message: string;
  undoLabel: string;
  onUndo: () => void;
  onDismiss: () => void;
  pending?: boolean;
}) {
  useEffect(() => {
    const id = window.setTimeout(onDismiss, 12_000);
    return () => window.clearTimeout(id);
  }, [onDismiss]);

  return (
    <div
      role="status"
      className="animate-settle flex flex-wrap items-center justify-between gap-3 border-b border-line-2 bg-amber-500/10 px-5 py-3"
    >
      <span className="text-xs font-bold text-amber-700 dark:text-amber-400">{message}</span>
      <button
        type="button"
        onClick={onUndo}
        disabled={pending}
        className="tap inline-flex items-center gap-1.5 rounded-lg bg-surface px-3 py-1.5 text-xs font-bold text-ink card-shadow transition hover:text-brand disabled:opacity-60"
      >
        <Undo size={14} />
        {undoLabel}
      </button>
    </div>
  );
}
