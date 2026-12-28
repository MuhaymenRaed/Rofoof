"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { Sound } from "@/components/icons";
import { player } from "@/lib/sound-player";
import { DEFAULT_VOLUME } from "@/lib/sections";

/**
 * A product's own mp3, played while its window is open. The tap that opened the
 * window is what lets the browser play it. The page's music gives way and picks
 * up again when the window closes. Never sent to someone saving data, or who
 * turned music off, unless they press the button.
 */
export function ProductSound({
  url,
  title = "",
  volume = DEFAULT_VOLUME,
  compact = false,
}: {
  url: string;
  title?: string;
  /** how loud, as the admin set it */
  volume?: number;
  /** just the button, where there is no room for the track's name */
  compact?: boolean;
}) {
  const { t } = useCatalog();
  const playing = useSyncExternalStore(player.subscribe, player.isPlaying, () => false);
  const off = useSyncExternalStore(player.subscribe, player.isOff, () => false);
  const on = playing && player.isOn(url);

  useEffect(() => {
    if (!player.isOff() && !player.isSparing()) void player.playOver({ url, loop: false, title, volume });
    return () => player.giveBack();
  }, [url, title, volume]);

  return (
    <button
      type="button"
      data-sound=""
      onClick={() => {
        if (on) {
          player.setOff(true);
          player.silence();
        } else {
          player.setOff(false);
          void player.playOver({ url, loop: false, title, volume });
        }
      }}
      aria-label={t(on ? "sound.mute" : "sound.play")}
      className={`tap inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-line-2 bg-surface-2 text-[11px] font-bold text-ink-2 transition hover:border-brand hover:text-brand ${
        compact ? "h-10 w-10" : "h-9 max-w-[11rem] px-3"
      }`}
    >
      {on ? (
        <span aria-hidden="true" className="sound-bars shrink-0 text-brand">
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : (
        <Sound size={16} muted={off} className="shrink-0" />
      )}
      {title && !compact && <span className="truncate">{title}</span>}
    </button>
  );
}
