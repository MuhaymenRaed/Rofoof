"use client";

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { Sound } from "@/components/icons";
import { openedByHand, useOfferedSections, usePageStyle } from "@/lib/hooks/use-page-style";
import { learnVolume } from "@/lib/loudness";
import { HOME_SECTION, sectionForPath, type SectionStyle } from "@/lib/sections";
import { player, type PlayerTrack } from "@/lib/sound-player";
import { whenIdle } from "@/lib/when-idle";

/** What a browser counts as the visitor touching the page: the press itself for
 *  a mouse, the finger coming up for a phone. */
const GESTURES = ["pointerdown", "pointerup", "touchend", "keydown"] as const;

/** sessionStorage, per track: one that plays once, already heard this visit. */
const heardKey = (url: string) => `rofoof.heard.${url}`;
function heard(url: string): boolean {
  try {
    return sessionStorage.getItem(heardKey(url)) !== null;
  } catch {
    return false;
  }
}
function markHeard(url: string) {
  try {
    sessionStorage.setItem(heardKey(url), "1");
  } catch {
    /* storage blocked: they may hear the greeting again, which is harmless */
  }
}

/** A section's music, if it has some. The home page's is the shop's: see below. */
const musicOf = (s: SectionStyle | undefined): PlayerTrack | null =>
  s && s.code !== HOME_SECTION && s.musicActive && s.musicUrl
    ? { url: s.musicUrl, loop: s.musicLoop, title: s.musicTitle, volume: s.musicVolume }
    : null;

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
 * shop's track follows it.
 *
 * A filter pressed for a section with music of its own is another matter: they
 * asked for it. It plays at once, every time it is picked, and doesn't wait for
 * the opening to end.
 *
 * Turning music off is remembered on every page, and a visitor saving data is
 * never sent any unless they press the button themselves.
 */
export function SectionSound() {
  const { t, sectionStyles } = useCatalog();
  const pathname = usePathname();
  // A work screen: the admin hears the shop in the shop.
  const quiet = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const style = usePageStyle();
  const home = sectionStyles[HOME_SECTION];
  const here = sectionStyles[sectionForPath(pathname) ?? ""];

  const { intro, own, page, shop } = useMemo(() => {
    const intro: PlayerTrack | null =
      home?.introActive && home.introUrl
        ? { url: home.introUrl, loop: false, title: home.introTitle, volume: home.introVolume }
        : null;
    const shop: PlayerTrack | null =
      home?.musicActive && home.musicUrl
        ? { url: home.musicUrl, loop: true, title: home.musicTitle, volume: home.musicVolume }
        : null;
    // The page as it is now, a picked section on top; and the page by itself.
    return { intro, own: musicOf(style), page: musicOf(here), shop };
  }, [home, style, here]);

  const playing = useSyncExternalStore(player.subscribe, player.isPlaying, () => false);
  const off = useSyncExternalStore(player.subscribe, player.isOff, () => false);
  const any = !quiet && !!(intro || own || shop);

  /** The page's track until now, and the one a press has just asked for. */
  const was = useRef("");
  const asked = useRef("");

  useEffect(() => {
    const url = own?.url ?? "";
    if (url !== was.current) asked.current = openedByHand() ? url : "";
    was.current = url;

    // Asked of the player as well: while the page wakes up, `off` doesn't know yet.
    if (quiet || off || player.isOff() || player.isSparing() || !(intro || own || shop)) {
      player.stop();
      return;
    }
    /** What comes after the opening: one that plays once only if they haven't had it. */
    const background = () => [own, page, shop].find((x) => x && (x.loop || !heard(x.url))) ?? null;
    /** What this visitor should hear now: null for nothing, undefined to leave
     *  what is on. */
    const next = (): PlayerTrack | null | undefined => {
      if (own && own.url === asked.current) return own;
      // An opening, or this page's greeting, is let finish.
      if ([intro, own].some((x) => x && !x.loop && player.isOn(x.url))) return undefined;
      return intro && !heard(intro.url) ? intro : background();
    };

    let gone = false;
    const forget = () => GESTURES.forEach((g) => document.removeEventListener(g, onGesture, true));
    const attempt = async () => {
      const track = gone ? undefined : next();
      if (track === undefined) return;
      if (track === null) return player.stop();
      const result = await player.play(track);
      // A file that won't play is not worth downloading again on every tap.
      if (result !== "blocked") forget();
      if (result !== "playing" && result !== "failed") return;
      if (!track.loop) markHeard(track.url);
      if (track.url === asked.current) {
        asked.current = "";
        // They are well into the shop by now: no welcome after this.
        if (intro) markHeard(intro.url);
      }
      if (gone || track.loop) return;
      // One that won't play mustn't cost them the music after it.
      if (result === "failed") return void attempt();
      const following = background();
      if (following) player.warmNext(following.url);
    };
    const stopListening = player.onEnded((url) => {
      // One that was cut off before it began, and only came on later, by the
      // player's own doing, has been heard now.
      markHeard(url);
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
    if (asked.current || navigator.userActivation?.hasBeenActive) {
      // They have already touched the site: a filter just now, or another page.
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
  }, [quiet, intro, own, page, shop, off]);

  // Filters with music of their own are in front of them. The beginning of the
  // first one's comes now, so that the press on it is answered without a wait.
  const offered = useOfferedSections();
  useEffect(() => {
    if (quiet || off || player.isSparing()) return;
    const track = offered.map((code) => musicOf(sectionStyles[code])).find((x) => x !== null);
    if (track) return whenIdle(() => player.warmMaybe(track.url));
  }, [quiet, off, offered, sectionStyles]);

  // Long before any music: see learnVolume().
  useEffect(() => whenIdle(() => void learnVolume()), []);

  // Quiet while the shop is in the background; carry on when they return.
  useEffect(() => {
    let held = false;
    const onVisibility = () => {
      if (document.hidden) held = player.hold();
      else if (held) {
        held = false;
        void player.resume();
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
    asked.current = "";
    // Asked for by hand, so heard or not doesn't matter, except that the opening
    // still comes first for someone who hasn't had it.
    const track = intro && !heard(intro.url) ? intro : (own ?? shop ?? intro);
    if (!track) return;
    if (!track.loop) markHeard(track.url);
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
