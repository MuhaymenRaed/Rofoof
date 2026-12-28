"use client";

import { useEffect, useRef, useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { PickFile, RemoveButton } from "@/components/dashboard/pick-file";
import { Sound } from "@/components/icons";
import { learnVolume, levelOf, type Level } from "@/lib/loudness";
import { DEFAULT_VOLUME, MIN_VOLUME } from "@/lib/sections";
import { uploadAudio } from "@/lib/upload-audio";

/** Past this, a track is worth a word about the connections it will play over. */
const BIG_AUDIO_MB = 3;

export interface Track {
  url: string;
  title: string;
  /** how loud, MIN_VOLUME to 100 */
  volume: number;
}
export const NO_TRACK: Track = { url: "", title: "", volume: DEFAULT_VOLUME };

/**
 * The track as customers will hear it: the player plays at the strength being
 * set, and follows the slider while it plays.
 */
function Preview({ url, volume }: { url: string; volume: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const level = useRef<Level | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    level.current ??= levelOf(ref.current);
    level.current.set(volume / 100);
  }, [volume]);
  // Before anything has loaded, so an iPhone's preview is as loud as it says too.
  useEffect(() => void learnVolume().then(() => level.current?.prepare()), []);

  return (
    // Nothing is downloaded until the admin presses play.
    <audio
      ref={ref}
      src={url}
      controls
      preload="none"
      onPlay={() => level.current?.wake()}
      className="h-11 w-full"
    />
  );
}

/**
 * One mp3: choose it, watch it upload, hear it, set how loud it plays, name it,
 * replace it, remove it. For the home page's two tracks, a section's music and a
 * product's. The caller keeps the track; this only makes one.
 */
export function AudioField({
  track,
  disabled = false,
  onTrack,
  onTitle,
  onTitleDone,
  onVolume,
  onBusy,
}: {
  track: Track;
  disabled?: boolean;
  /** a new file is stored, or the track was removed ("") */
  onTrack: (url: string) => void;
  onTitle: (title: string) => void;
  /** the name field was left: for callers that save as they go */
  onTitleDone?: () => void;
  /** every step of the slider */
  onVolume: (volume: number) => void;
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
          <Preview key={track.url} url={track.url} volume={track.volume} />
          <label className="flex items-center gap-3 rounded-xl border border-line-2 bg-surface-2/40 px-3.5 py-2.5">
            <span className="shrink-0 text-xs font-bold text-ink-2">{t("dash.sections.volume")}</span>
            <input
              type="range"
              min={MIN_VOLUME}
              max={100}
              step={5}
              value={track.volume}
              disabled={disabled}
              onChange={(e) => onVolume(Number(e.target.value))}
              className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-surface-3 accent-brand"
            />
            <output className="w-10 shrink-0 text-end text-xs font-extrabold tabular-nums text-ink">{track.volume}%</output>
          </label>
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
