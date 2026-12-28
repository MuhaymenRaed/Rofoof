"use client";

import { useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { PickFile, RemoveButton } from "@/components/dashboard/pick-file";
import { RetryImage } from "@/components/ui/retry-image";
import { Photo } from "@/components/icons";
import { uploadDisplayImage } from "@/lib/upload-image";

/** One replaceable picture: what is there now, and the two things to do to it. */
export function PictureSlot({
  title,
  hint,
  url,
  fallback,
  shape,
  folder,
  onChange,
  onBusy,
}: {
  title: string;
  hint: string;
  url: string;
  /** what customers see while the admin hasn't set one */
  fallback?: string;
  /** size classes for the frame */
  shape: string;
  /** where in the product-images bucket it is stored */
  folder: string;
  onChange: (url: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useCatalog();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown = url || fallback;

  async function pick(file: File) {
    setFailed(false);
    setBusy(true);
    onBusy(true);
    const next = await uploadDisplayImage(file, folder).catch(() => null);
    setBusy(false);
    onBusy(false);
    if (next) onChange(next);
    else setFailed(true);
  }

  return (
    <div className="flex gap-3.5 rounded-2xl border border-line-2 bg-surface-2/40 p-3.5">
      <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line-2 bg-surface text-ink-3 ${shape}`}>
        {shown ? (
          <RetryImage src={shown} alt="" fill sizes="120px" className={`object-cover ${url ? "" : "opacity-60"}`} />
        ) : (
          <Photo size={20} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold text-ink">{title}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">{hint}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <PickFile accept="image/*" onPick={pick} disabled={busy}>
            {t(busy ? "dash.sections.uploading" : url ? "dash.sections.replace" : "dash.sections.image")}
          </PickFile>
          {url && !busy && <RemoveButton onClick={() => onChange("")}>{t("dash.sections.remove")}</RemoveButton>}
        </div>
        {failed && (
          <p role="alert" className="mt-2 text-[11px] font-bold text-red-500">
            {t("dash.media.failed")}
          </p>
        )}
      </div>
    </div>
  );
}
