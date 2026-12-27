"use client";

import { useEffect, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { Sound } from "@/components/icons";
import { HOME_SECTION, sectionForPath } from "@/lib/sections";
import { player, savingData } from "@/lib/sound-player";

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

const INTRO = "intro";

/**
 * The music of the page being viewed: the mp3 the admin gave the home page, the
 * special-orders page or a section (Dashboard → Storefront), and the button that
 * stops it.
 *
 * It starts with the visitor's first tap, not before: browsers refuse sound
 * until then, and nothing is downloaded until it is about to play. A track that
 * doesn't loop is a greeting, heard once per section per visit; a looping one is
 * background music and carries on whenever they come back. The home page has two:
 * a short one that opens the site, once per visit, and the long one after it.
 * Turning it off is remembered on every page, and a visitor saving data is never sent it unless
 * they press the button themselves.
 */
export function SectionSound() {
  const { t, sectionStyles } = useCatalog();
  const code = sectionForPath(usePathname());
  const style = code ? sectionStyles[code] : undefined;
  const url = style?.musicActive ? style.musicUrl : "";
  const loop = style?.musicLoop ?? false;
  const title = style?.musicTitle ?? "";
  const intro = code === HOME_SECTION && style?.introActive ? style.introUrl : "";
  const introTitle = style?.introTitle ?? "";

  const playing = useSyncExternalStore(player.subscribe, player.isPlaying, () => false);
  const off = useSyncExternalStore(player.subscribe, player.isOff, () => false);

  // The page's own music: started if the browser allows it, or on the next tap.
  useEffect(() => {
    if (!code || off || savingData()) {
      player.stop();
      return;
    }
    /** What this visitor should hear now: the opening, then the page's own. */
    const next = () => {
      if (intro && heard(INTRO) !== intro) return { url: intro, loop: false, title: introTitle, key: INTRO };
      if (url && (loop || heard(code) !== url)) return { url, loop, title, key: code };
      return null;
    };
    const first = next();
    if (!first) {
      // Heard already. If it is still playing, let it finish.
      const current = player.current();
      if (!current || (current !== url && current !== intro)) player.stop();
      return;
    }

    let gone = false;
    const forget = () => GESTURES.forEach((g) => document.removeEventListener(g, onGesture, true));
    const attempt = async () => {
      const track = next();
      if (!track || gone) return;
      const result = await player.play(track.url, track.loop, track.title);
      // A file that won't play is not worth downloading again on every tap.
      if (result !== "blocked") forget();
      if (gone) return;
      if ((result === "playing" || result === "failed") && !track.loop) markHeard(track.key, track.url);
      // An opening that won't play mustn't cost them the music after it.
      if (result === "failed" && track.key === INTRO) void attempt();
    };
    const stopListening = player.onEnded((src) => {
      if (src === intro) void attempt();
    });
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
      stopListening();
      forget();
    };
  }, [url, loop, title, intro, introTitle, code, off]);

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

  if ((!url && !intro) || !code) return null;

  const toggle = () => {
    if (playing) {
      player.setOff(true);
      return;
    }
    player.setOff(false);
    // Asked for by hand, so heard or not doesn't matter: the page's own track,
    // or the opening where that is all there is.
    const main = url ? { url, loop, title, key: code } : { url: intro, loop: false, title: introTitle, key: INTRO };
    if (!main.loop) markHeard(main.key, main.url);
    void player.play(main.url, main.loop, main.title);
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
