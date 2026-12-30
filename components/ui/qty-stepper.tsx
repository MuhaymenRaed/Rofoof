"use client";

import { Plus, Minus } from "@/components/icons";

export function QtyStepper({
  value,
  onChange,
  min = 1,
  max,
  size = "md",
  fluid = false,
  bare = false,
}: {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  /** units left — the + stops here. Undefined means no ceiling. */
  max?: number;
  size?: "sm" | "md";
  /** as wide as its container, for tiles narrower than the stepper itself */
  fluid?: boolean;
  /** without its box, inside a card that is one: each part a third of the width */
  bare?: boolean;
}) {
  const atMax = max != null && value >= max;
  const btn = bare ? "h-8 w-full" : size === "sm" ? "h-7 w-7" : "h-9 w-9";
  const box = bare
    ? "grid grid-cols-3"
    : `rounded-xl border border-line bg-surface-2 ${fluid ? "flex w-full p-0.5" : "inline-flex p-1"}`;
  const count = bare
    ? value > 0 ? "text-brand" : "text-ink-3"
    : `text-ink ${fluid ? "min-w-0 flex-1" : "w-8"}`;
  return (
    <div className={`items-center ${box}`}>
      <button
        type="button"
        aria-label="−"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        className={`tap grid ${btn} place-items-center rounded-lg text-ink-2 transition hover:bg-surface hover:text-brand disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-2`}
      >
        <Minus size={size === "sm" ? 14 : 16} />
      </button>
      <span className={`text-center text-sm font-extrabold tabular-nums ${count}`}>{value}</span>
      <button
        type="button"
        aria-label="+"
        onClick={() => onChange(value + 1)}
        disabled={atMax}
        className={`tap grid ${btn} place-items-center rounded-lg text-ink-2 transition hover:bg-surface hover:text-brand disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-ink-2`}
      >
        <Plus size={size === "sm" ? 14 : 16} />
      </button>
    </div>
  );
}
