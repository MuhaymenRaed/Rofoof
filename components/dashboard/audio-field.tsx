"use client";

import { useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { PickFile, RemoveButton } from "@/components/dashboard/pick-file";
import { Sound } from "@/components/icons";
import { uploadAudio } from "@/lib/upload-audio";

/** Past this, a track is worth a word about the connections it will play over. */
const BIG_AUDIO_MB = 3;

export interface Track {
  url: string;
  title: string;
}

/**
 * One mp3: choose it, watch it upload, hear it, name it, replace it, remove it.
 * For the home page's two tracks, a section's music and a product's. The caller
 * keeps the track; this only makes one.
 */
export function AudioField({
  track,
  disabled = false,
  onTrack,
  onTitle,
  onTitleDone,
  onBusy,
}: {
  track: Track;
  disabled?: boolean;
  /** a new file is stored, or the track was removed ("") */
  onTrack: (url: string) => void;
  onTitle: (title: string) => void;
  /** the name field was left: for callers that save as they go */
  onTitleDone?: () => void;
  onBusy?: (busy: boolean) => void;
}) {
  const { t } = useCatalog();
  /** 0–1 while a track is on its way up */
  const [progress, setProgress] = useState<number | null>(null);
  const [note, setNote] = useState<{ text: string; bad: boolean } | null>(null);
  const uploading = progress !== null;

  async function pick(file: File) {
    setNote(null);
    setProgress(0);
    onBusy?.(true);
    const res = await uploadAudio(file, setProgress).catch(
      () => ({ ok: false, error: "upload_failed" }) as const,
    );
    setProgress(null);
    onBusy?.(false);
    if (!res.ok) {
      setNote({ text: t(res.error === "bad_audio" ? "dash.sections.badAudio" : "dash.sections.audioFailed"), bad: true });
      return;
    }
    onTrack(res.url);
    const mb = file.size / 1024 / 1024;
    if (mb > BIG_AUDIO_MB) setNote({ text: t("dash.sections.audioBig").replace("{n}", mb.toFixed(1)), bad: false });
  }

  return (
    <div className="space-y-3">
      {track.url && (
        <>
          {/* Nothing is downloaded until the admin presses play. */}
          <audio key={track.url} src={track.url} controls preload="none" className="h-11 w-full" />
          <input
            value={track.title}
            onChange={(e) => onTitle(e.target.value)}
            onBlur={onTitleDone}
            maxLength={120}
            aria-label={t("dash.sections.musicTitle")}
            placeholder={t("dash.sections.musicTitle")}
            className="dash-input"
          />
        </>
      )}

      {uploading ? (
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-bold tabular-nums text-ink-2">
            {t("dash.sections.uploading")} {Math.round(progress * 100)}%
          </span>
          <span
            role="progressbar"
            aria-label={t("dash.sections.uploading")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
            className="h-2 min-w-24 flex-1 overflow-hidden rounded-full bg-surface-3"
          >
            <span
              className="block h-full origin-left rounded-full bg-brand transition-transform duration-200 rtl:origin-right"
              style={{ transform: `scaleX(${progress})` }}
            />
          </span>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <PickFile accept="audio/mpeg,.mp3" onPick={pick} disabled={disabled}>
            <Sound size={14} />
            {t(track.url ? "dash.sections.replace" : "dash.sections.audio")}
          </PickFile>
          {track.url && (
            <RemoveButton
              disabled={disabled}
              onClick={() => {
                setNote(null);
                onTrack("");
              }}
            >
              {t("dash.sections.remove")}
            </RemoveButton>
          )}
        </div>
      )}
      {note && (
        <p
          role={note.bad ? "alert" : "status"}
          className={`text-[11px] font-bold ${note.bad ? "text-red-500" : "text-amber-700 dark:text-amber-400"}`}
        >
          {note.text}
        </p>
      )}
    </div>
  );
}
