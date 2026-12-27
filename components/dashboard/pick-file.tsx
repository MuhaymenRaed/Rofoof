"use client";

import { useRef, type ReactNode } from "react";

/** A hidden file input behind a button that looks like one. */
export function PickFile({
  accept,
  onPick,
  disabled,
  children,
}: {
  accept: string;
  onPick: (file: File) => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="tap inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-4 py-2 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand disabled:opacity-50"
      >
        {children}
      </button>
    </>
  );
}

export function RemoveButton({ onClick, disabled, children }: { onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="tap rounded-xl px-3 py-2 text-xs font-bold text-ink-3 transition hover:text-red-500 disabled:opacity-50"
    >
      {children}
    </button>
  );
}
