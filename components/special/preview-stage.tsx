"use client";

import { useEffect } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { X } from "@/components/icons";

/**
 * One preview, large, on the plain grey the shop photographs its work on. Opened
 * by tapping the small one, so on a phone the preview never stands between the
 * customer and what they came to do.
 */
export function PreviewStage({
  width,
  onClose,
  action,
  children,
}: {
  width: string;
  onClose: () => void;
  /** something to do with it, under it */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useCatalog();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("special.zoom")}
      onClick={onClose}
      // With a button under it, a short screen has no room left for it beside the
      // close button: it stays below that.
      className={`backdrop-in fixed inset-0 z-[80] flex flex-col items-center justify-center gap-6 bg-[radial-gradient(circle_at_50%_38%,#c3c3c7,#77777e)] p-6 ${action ? "pt-[4.5rem]" : ""}`}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label={t("aria.close")}
        className="tap absolute end-4 top-[max(1rem,env(safe-area-inset-top))] grid h-11 w-11 place-items-center rounded-full bg-black/55 text-white transition hover:bg-black/75"
      >
        <X size={20} />
      </button>
      <div onClick={(e) => e.stopPropagation()} className="animate-pop" style={{ width }}>
        {children}
      </div>
      {action && <div onClick={(e) => e.stopPropagation()}>{action}</div>}
      <p className="max-w-sm rounded-full bg-black/55 px-4 py-2 text-center text-[11px] font-semibold leading-relaxed text-white">
        {t("special.previewNote")}
      </p>
    </div>
  );
}
