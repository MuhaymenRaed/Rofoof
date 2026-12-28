"use client";

import { useEffect } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { X } from "@/components/icons";

/**
 * One preview, large, on the plain grey the shop photographs its work on. Opened
 * by tapping the small one, so on a phone the preview never stands between the
 * customer and what they came to do.
 */
export function PreviewStage({ width, onClose, children }: { width: string; onClose: () => void; children: React.ReactNode }) {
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
      className="backdrop-in fixed inset-0 z-[80] flex flex-col items-center justify-center gap-6 bg-[radial-gradient(circle_at_50%_38%,#c3c3c7,#77777e)] p-6"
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
      <p className="max-w-sm rounded-full bg-black/55 px-4 py-2 text-center text-[11px] font-semibold leading-relaxed text-white">
        {t("special.previewNote")}
      </p>
    </div>
  );
}
