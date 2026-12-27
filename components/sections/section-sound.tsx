"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { Sound } from "@/components/icons";
import { sectionForPath } from "@/lib/sections";
import { player } from "@/lib/sound-player";

/** What a browser counts as the visitor touching the page. */
const GESTURES = ["pointerup", "touchend", "keydown"] as const;

/** sessionStorage, per section: the greeting already heard there this visit. */
const heardKey = (code: string) => `rofoof.sound.${code}`;
function heard(code: string): string | null {
  try {
    return sessionStorage.getItem(heardKey(code));
  } catch {
    return null;
  }
}
function markHeard(code: string, url: string) {
  try {
    sessionStorage.setItem(heardKey(code), url);
  } catch {
    /* storage blocked: they may hear the greeting again, which is harmless */
  }
}

const savingData = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/**
 * The music of the page being viewed: the mp3 the admin gave the home page, the
 * special-orders page or a section (Dashboard → Storefront), and the button that
 * stops it.
 *
 * It starts with the visitor's first tap, not before: browsers refuse sound
 * until then, and nothing is downloaded until it is about to play. A track that
 * doesn't loop is a greeting, heard once per section per visit; a looping one is
 * background music and carries on whenever they come back. Turning it off is
 * remembered on every page, and a visitor saving data is never sent it unless
 * they press the button themselves.
 */
export function SectionSound() {
  const { t, sectionStyles } = useCatalog();
  const code = sectionForPath(usePathname());
  const style = code ? sectionStyles[code] : undefined;
  const url = style?.musicActive ? style.musicUrl : "";
  const loop = style?.musicLoop ?? false;
  const title = style?.musicTitle ?? "";

  const playing = useSyncExternalStore(player.subscribe, player.isPlaying, () => false);
  const off = useSyncExternalStore(player.subscribe, player.isOff, () => false);

  // The page's own music: started if the browser allows it, or on the next tap.
  useEffect(() => {
    if (!url || !code || off || savingData()) {
      player.stop();
      return;
    }
    if (!loop && heard(code) === url) {
      if (player.current() !== url) player.stop();
      return;
    }

    let gone = false;
    const forget = () => GESTURES.forEach((g) => document.removeEventListener(g, onGesture, true));
    const attempt = async () => {
      const result = await player.play(url, loop, title);
      // A file that won't play is not worth downloading again on every tap.
      if (result !== "blocked") forget();
      if (result === "playing" && !gone && !loop) markHeard(code, url);
    };
    const onGesture = (e: Event) => {
      const el = e.target instanceof Element ? e.target : null;
      // The button speaks for itself; and a tap on the way to another page
      // shouldn't set off a second of this one's music.
      if (el?.closest("[data-sound]")) return;
      const link = el?.closest<HTMLAnchorElement>("a[href]");
      if (link && link.pathname !== window.location.pathname) return;
      void attempt();
    };

    GESTURES.forEach((g) => document.addEventListener(g, onGesture, { capture: true, passive: true }));
    // They have already touched the site (they came here from another page).
    if (navigator.userActivation?.hasBeenActive) void attempt();
    return () => {
      gone = true;
      forget();
    };
  }, [url, loop, title, code, off]);

  // Quiet while the shop is in the background; carry on when they return.
  useEffect(() => {
    let held = false;
    const onVisibility = () => {
      if (document.hidden) held = player.hold();
      else if (held) {
        held = false;
        player.resume();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  if (!url || !code) return null;

  const toggle = () => {
    if (playing) {
      player.setOff(true);
      return;
    }
    player.setOff(false);
    if (!loop) markHeard(code, url);
    void player.play(url, loop, title);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      data-sound=""
      aria-label={t(playing ? "sound.mute" : "sound.play")}
      className="sound-button tap grid h-11 w-11 place-items-center rounded-2xl border border-line bg-surface text-ink-2 transition hover:border-brand hover:text-brand"
    >
      {playing ? (
        <span aria-hidden="true" className="sound-bars text-brand">
          <i />
          <i />
          <i />
          <i />
        </span>
      ) : (
        <Sound size={20} muted={off} />
      )}
    </button>
  );
}
