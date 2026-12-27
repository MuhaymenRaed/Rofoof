"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { Sound } from "@/components/icons";
import { player, savingData } from "@/lib/sound-player";

/**
 * A product's own mp3, played while its window is open. The tap that opened the
 * window is what lets the browser play it. The page's music gives way and picks
 * up again when the window closes. Never sent to someone saving data, or who
 * turned music off, unless they press the button.
 */
export function ProductSound({ url, title }: { url: string; title?: string }) {
  const { t } = useCatalog();
  const playing = useSyncExternalStore(player.subscribe, player.isPlaying, () => false);
  const off = useSyncExternalStore(player.subscribe, player.isOff, () => false);
  const on = playing && player.current() === url;

  useEffect(() => {
    if (!player.isOff() && !savingData()) void player.playOver(url, title ?? "");
    return () => player.giveBack();
  }, [url, title]);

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
          void player.playOver(url, title ?? "");
        }
      }}
      aria-label={t(on ? "sound.mute" : "sound.play")}
      className="tap inline-flex h-9 max-w-[11rem] items-center gap-2 rounded-full border border-line-2 bg-surface-2 px-3 text-[11px] font-bold text-ink-2 transition hover:border-brand hover:text-brand"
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
      {title && <span className="truncate">{title}</span>}
    </button>
  );
}
