"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useCatalog } from "@/components/providers/store-provider";
import { X } from "@/components/icons";

/**
 * The dashboard's editing window: a title, a form that scrolls under it, and one
 * save button that is always in reach. With unsaved changes, leaving — the X,
 * Escape or a tap outside — takes a second tap, so work isn't lost to a stray
 * thumb.
 */
export function EditorDialog({
  title,
  dirty,
  saving,
  uploading = false,
  error,
  saveLabel,
  accent = "var(--brand)",
  onSave,
  onClose,
  children,
}: {
  title: string;
  dirty: boolean;
  saving: boolean;
  /** files still on their way to storage: saving waits for them */
  uploading?: boolean;
  error: string | null;
  saveLabel: string;
  accent?: string;
  onSave: () => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useCatalog();
  const [armed, setArmed] = useState(false);

  const requestClose = useCallback(() => {
    if (saving) return;
    if (dirty && !armed) setArmed(true);
    else onClose();
  }, [saving, dirty, armed, onClose]);

  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(id);
  }, [armed]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && requestClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose]);
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[75] flex items-end justify-center sm:items-center sm:p-4">
      <div onClick={requestClose} className="backdrop-in absolute inset-0 bg-black/60" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ "--c": accent } as React.CSSProperties & Record<string, string>}
        className="relative z-10 flex max-h-[94dvh] w-full animate-pop flex-col overflow-hidden rounded-t-3xl border border-line-2 bg-surface shadow-2xl sm:max-h-[90vh] sm:max-w-3xl sm:rounded-3xl"
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line-2 px-5 py-4 sm:px-6">
          <h2 className="min-w-0 truncate text-base font-black text-ink">{title}</h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t("aria.close")}
            className="tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-2 transition hover:bg-surface-2"
          >
            <X size={18} />
          </button>
        </header>
        {armed && (
          <p role="status" className="shrink-0 animate-settle bg-amber-500/12 px-5 py-2.5 text-center text-xs font-bold text-amber-700 dark:text-amber-400">
            {t("dash.unsaved")}
          </p>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">{children}</div>

        <footer className="shrink-0 border-t border-line-2 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5 sm:px-6">
          {error && (
            <p role="alert" className="mb-2.5 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onSave}
            disabled={saving || uploading}
            className="tap cta w-full rounded-2xl bg-[var(--c)] py-3.5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? t("dash.sections.uploading") : saving ? "…" : saveLabel}
          </button>
        </footer>
      </section>
    </div>,
    document.body,
  );
}

/** A labelled field, with an optional line of help under it. */
export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11px] text-ink-3">{hint}</span>}
    </label>
  );
}
