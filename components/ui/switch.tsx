"use client";

/** The dashboard's on/off switch. Slides by transform, so it never relayouts. */
export function Switch({
  on,
  onClick,
  label,
  disabled,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`tap relative h-6 w-11 shrink-0 rounded-full transition ${
        on ? "bg-emerald-500" : "bg-surface-3"
      } disabled:opacity-60`}
    >
      <span
        className={`absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
          on ? "translate-x-5 rtl:-translate-x-5" : ""
        }`}
      />
    </button>
  );
}
