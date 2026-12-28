"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { Sound } from "@/components/icons";
import { usePageStyle } from "@/lib/hooks/use-page-style";
import { HOME_SECTION } from "@/lib/sections";
import { player, type PlayerTrack } from "@/lib/sound-player";
import { whenIdle } from "@/lib/when-idle";

/** What a browser counts as the visitor touching the page: the press itself for
 *  a mouse, the finger coming up for a phone. */
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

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
type Keyed = PlayerTrack & { key: string };

/**
 * The shop's music, and the button that stops it.
 *
 * Whatever page a visitor lands on, the shop's opening track greets them, once
 * per visit; then the page's own music plays where the admin gave it some (a
 * section, a sub-section, special orders), and everywhere else the shop's long
 * track, which carries on from page to page without starting over.
 *
 * Browsers refuse sound until the visitor has touched the page, so the opening
 * is loaded as soon as the page is up and answers the very first tap; where a
 * browser does allow it (the installed app, often) it doesn't wait for one. A
 * page's track that doesn't loop is a greeting, heard once per visit, and the
 * shop's track follows it. Turning music off is remembered on every page, and a
 * visitor saving data is never sent any unless they press the button themselves.
 */
export function SectionSound() {
  const { t, sectionStyles } = useCatalog();
  const pathname = usePathname();
  // A work screen: the admin hears the shop in the shop.
  const quiet = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const style = usePageStyle();
  const home = sectionStyles[HOME_SECTION];

  const { intro, own, shop } = useMemo(() => {
    const intro: Keyed | null =
      home?.introActive && home.introUrl
        ? { key: INTRO, url: home.introUrl, loop: false, title: home.introTitle, volume: home.introVolume }
        : null;
    const shop: Keyed | null =
      home?.musicActive && home.musicUrl
        ? { key: HOME_SECTION, url: home.musicUrl, loop: true, title: home.musicTitle, volume: home.musicVolume }
        : null;
    const own: Keyed | null =
      style && style.code !== HOME_SECTION && style.musicActive && style.musicUrl
        ? { key: style.code, url: style.musicUrl, loop: style.musicLoop, title: style.musicTitle, volume: style.musicVolume }
        : null;
    return { intro, own, shop };
  }, [home, style]);

  const playing = useSyncExternalStore(player.subscribe, player.isPlaying, () => false);
  const off = useSyncExternalStore(player.subscribe, player.isOff, () => false);
  const any = !quiet && !!(intro || own || shop);

  useEffect(() => {
    if (quiet || off || player.isSparing() || !(intro || own || shop)) {
      player.stop();
      return;
    }
    /** What this visitor should hear now, or null to leave things as they are. */
    const next = (): Keyed | null => {
      // An opening, or this page's greeting, is let finish.
      if ([intro, own].some((x) => x && !x.loop && player.isOn(x.url))) return null;
      if (intro && heard(INTRO) !== intro.url) return intro;
      if (own && (own.loop || heard(own.key) !== own.url)) return own;
      return shop;
    };

    let gone = false;
    const forget = () => GESTURES.forEach((g) => document.removeEventListener(g, onGesture, true));
    const attempt = async () => {
      const track = gone ? null : next();
      if (!track) return;
      const result = await player.play(track);
      // A file that won't play is not worth downloading again on every tap.
      if (result !== "blocked") forget();
      if (gone) return;
      if ((result === "playing" || result === "failed") && !track.loop) markHeard(track.key, track.url);
      // One that won't play mustn't cost them the music after it.
      if (result === "failed" && !track.loop) void attempt();
      const after = next();
      if (result === "playing" && !track.loop) {
        const following = after ?? (track === intro ? (own ?? shop) : shop);
        if (following && following.url !== track.url) player.warmNext(following.url);
      }
    };
    const stopListening = player.onEnded((url) => {
      // One that was cut off before it began, and only came on later, by the
      // player's own doing, has been heard now.
      for (const x of [intro, own]) if (x && !x.loop && x.url === url) markHeard(x.key, url);
      void attempt();
    });
    const onGesture = (e: Event) => {
      // On a phone the press may still turn into a scroll; the lift decides.
      if (e.type === "pointerdown" && (e as PointerEvent).pointerType !== "mouse") return;
      const el = e.target instanceof Element ? e.target : null;
      // The button speaks for itself.
      if (el?.closest("[data-sound]")) return;
      // A tap on the way to another page starts the shop's opening, but not a
      // second of this page's own music.
      const link = el?.closest<HTMLAnchorElement>("a[href]");
      if (link && link.pathname !== window.location.pathname && next() !== intro) return;
      void attempt();
    };

    GESTURES.forEach((g) => document.addEventListener(g, onGesture, { capture: true, passive: true }));
    let cancelIdle = () => {};
    if (navigator.userActivation?.hasBeenActive) {
      // They have already touched the site: they came here from another page.
      void attempt();
    } else {
      cancelIdle = whenIdle(async () => {
        const first = next();
        if (gone || !first) return;
        await player.warm(first.url);
        void attempt();
      }, 500);
    }
    return () => {
      gone = true;
      cancelIdle();
      stopListening();
      forget();
    };
  }, [quiet, intro, own, shop, off]);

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

  if (!any) return null;

  const toggle = () => {
    if (playing) {
      player.setOff(true);
      return;
    }
    player.setOff(false);
    // Asked for by hand, so heard or not doesn't matter, except that the opening
    // still comes first for someone who hasn't had it.
    const track = intro && heard(INTRO) !== intro.url ? intro : (own ?? shop ?? intro);
    if (!track) return;
    if (!track.loop) markHeard(track.key, track.url);
    void player.play(track);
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
