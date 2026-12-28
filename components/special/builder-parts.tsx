"use client";

import { useRef } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { Check, Plus } from "@/components/icons";

/** What the sheet builder and the piece builder are both made of. */

/** A button that opens the phone's pictures. */
export function PickButton({
  onFiles,
  disabled,
  className,
  children,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
      <button type="button" onClick={() => ref.current?.click()} disabled={disabled} className={className}>
        {children}
      </button>
    </>
  );
}

/** The first thing to do in the window, and the one line of help it takes. */
export function AddArea({
  hint,
  onFiles,
  converting,
}: {
  hint: string;
  onFiles: (files: File[]) => void;
  converting: boolean;
}) {
  const { t } = useCatalog();
  return (
    <PickButton
      onFiles={onFiles}
      disabled={converting}
      className="tap tap-soft flex min-h-44 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[color-mix(in_srgb,var(--c)_45%,transparent)] bg-[color-mix(in_srgb,var(--c)_6%,var(--surface))] px-6 py-5 text-center transition hover:border-[var(--c)]"
    >
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[var(--c)] text-white">
        <Plus size={24} />
      </span>
      <span className="mt-3 text-[15px] font-extrabold text-ink">{t(converting ? "special.converting" : "custom.addImages")}</span>
      <span className="mt-1 max-w-xs text-pretty text-xs font-medium leading-relaxed text-ink-3">{hint}</span>
    </PickButton>
  );
}

/** The same button once there are pictures: one more tile beside them. */
export function AddTile({
  onFiles,
  converting,
  className,
}: {
  onFiles: (files: File[]) => void;
  converting: boolean;
  className: string;
}) {
  const { t } = useCatalog();
  return (
    <PickButton
      onFiles={onFiles}
      disabled={converting}
      className={`tap grid place-items-center rounded-2xl border-2 border-dashed border-[color-mix(in_srgb,var(--c)_45%,transparent)] bg-[color-mix(in_srgb,var(--c)_5%,var(--surface))] p-2 text-center text-[11px] font-bold text-[var(--c)] transition hover:border-[var(--c)] disabled:opacity-50 ${className}`}
    >
      <span className="grid place-items-center gap-1">
        <Plus size={20} />
        {t(converting ? "special.converting" : "custom.addImages")}
      </span>
    </PickButton>
  );
}

/** One of two sizes, with what each costs. */
export function SizeToggle<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string; price: string; note?: string }[];
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`tap rounded-2xl border-2 px-3 py-2.5 text-start transition ${
              on
                ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_10%,var(--surface))]"
                : "border-line-2 bg-surface hover:border-[var(--c)]"
            }`}
          >
            <span className={`flex items-center justify-between gap-1.5 text-[13px] font-extrabold ${on ? "text-[var(--c)]" : "text-ink"}`}>
              {o.label}
              {on && <Check size={14} className="shrink-0" />}
            </span>
            <span className={`mt-0.5 block text-[15px] font-black tabular-nums ${on ? "text-[var(--c)]" : "text-ink"}`}>{o.price}</span>
            {o.note && <span className="mt-0.5 block text-[11px] font-medium text-ink-3">{o.note}</span>}
          </button>
        );
      })}
    </div>
  );
}
