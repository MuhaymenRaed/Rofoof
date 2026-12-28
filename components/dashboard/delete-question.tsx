"use client";

import { useCatalog } from "@/components/providers/store-provider";

/**
 * "Delete this? Yes / Cancel", in place of whatever was pressed. It stays until
 * it is answered: a second tap that has to come quickly is easy to miss, and
 * looks like a button that does nothing.
 */
export function DeleteQuestion({
  question,
  onYes,
  onNo,
  className,
}: {
  question: string;
  onYes: () => void;
  onNo: () => void;
  className: string;
}) {
  const { t } = useCatalog();
  const button = "tap rounded-xl px-4 py-2.5 text-xs font-bold transition";
  return (
    <div role="alertdialog" aria-label={question} className={`animate-settle ${className}`}>
      <p className="text-[13px] font-extrabold leading-snug text-ink">{question}</p>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" onClick={onYes} className={`${button} bg-red-500 text-white hover:bg-red-600`}>
          {t("dash.deleteYes")}
        </button>
        <button type="button" onClick={onNo} className={`${button} border border-line bg-surface text-ink-2 hover:border-ink-3`}>
          {t("dash.cancel")}
        </button>
      </div>
    </div>
  );
}
