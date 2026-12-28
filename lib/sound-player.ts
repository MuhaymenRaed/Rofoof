/**
 * The shop's one music player, behind the music of the pages
 * (components/sections/section-sound.tsx) and a product's own
 * (components/layout/product-sound.tsx).
 *
 * One audio element for the life of the app: iOS only lets an element play
 * unprompted after a tap has started it once, so a new element per page would
 * fall silent again on every page. It lives outside React for the same reason —
 * pages come and go, the music doesn't.
 */

import { giveUpOnGain, learnVolume, levelOf, type Level } from "./loudness";

/** localStorage: "off" once a customer has turned music off, on every page. */
const PREF_KEY = "rofoof.sound";

export interface PlayerTrack {
  url: string;
  loop: boolean;
  title: string;
  /** how loud, 0 to 100, as the admin set it */
  volume: number;
}
/** "blocked": the browser wants a tap first. "failed": this file won't play.
 *  "waiting": a product's window has the player; this follows when it closes.
 *  "replaced": stopped, or something else asked for, before it could begin. */
type Outcome = "playing" | "blocked" | "failed" | "waiting" | "replaced";

let audio: HTMLAudioElement | null = null;
let level: Level | null = null;
/** What should be playing: a slow start that is no longer wanted stays silent. */
let wanted = "";
let now: PlayerTrack | null = null;
let playing = false;
let off: boolean | null = null;
/** They pressed the button for music themselves, this visit. */
let invited = false;
let cancelFade = () => {};
/** A product's window is open and playing over the page. */
let front = false;
/** The page's own music meanwhile, and where it had got to. */
let behind: { track: PlayerTrack; at: number } | null = null;
/** Where each background track was left, to carry on from there. */
const places = new Map<string, number>();
/** Loads the start of what comes next, so there is no gap before it. */
let ahead: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();
const endings = new Set<(url: string) => void>();

const notify = () => listeners.forEach((fn) => fn());
function setPlaying(next: boolean) {
  if (playing === next) return;
  playing = next;
  notify();
}

function element(): { el: HTMLAudioElement; level: Level } {
  if (audio && level) return { el: audio, level };
  const el = new Audio();
  audio = el;
  level = levelOf(el);
  // Not a byte of music until it is wanted.
  el.preload = "none";
  el.addEventListener("playing", () => setPlaying(true));
  for (const ev of ["pause", "ended", "error"]) el.addEventListener(ev, () => audio === el && setPlaying(false));
  el.addEventListener("ended", () => endings.forEach((fn) => fn(el.src)));
  // Safari: play along with whatever the customer is already listening to, and
  // respect the phone's silent switch.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "ambient";
  return { el, level };
}

function fadeTo(to: number, ms: number, done?: () => void) {
  cancelFade();
  const l = level;
  if (!l) return;
  const from = l.get();
  const begun = performance.now();
  const id = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - begun) / ms);
    l.set(from + (to - from) * k);
    if (k < 1) return;
    window.clearInterval(id);
    done?.();
  }, 20);
  cancelFade = () => window.clearInterval(id);
}

/** Background music picks up where it was left; an opening starts at its start. */
function leave() {
  if (audio && now?.loop && audio.src === now.url) places.set(now.url, audio.currentTime);
}

async function start(track: PlayerTrack, at?: number): Promise<Outcome> {
  const { url, loop, title } = track;
  const loud = track.volume / 100;
  wanted = url;
  const { el, level: l } = element();
  l.wake();
  if (el.src === url && !el.paused) {
    // Already on, perhaps on its way out: bring it back rather than restart.
    now = track;
    el.loop = loop;
    fadeTo(loud, 300);
    return "playing";
  }
  leave();
  now = track;
  cancelFade();
  if (el.src !== url) {
    l.prepare();
    el.src = url;
    at ??= loop ? places.get(url) : 0;
  }
  if (at) el.currentTime = at;
  el.loop = loop;
  l.set(0);
  try {
    await el.play();
  } catch (e) {
    if (wanted !== url) return "replaced";
    if (e instanceof DOMException && e.name === "NotAllowedError") return "blocked";
    // An iPhone that won't take the file through a gain still plays it plainly.
    if (l.led()) {
      giveUpOnGain();
      el.removeAttribute("src");
      audio = level = null;
      return start(track, at);
    }
    return "failed";
  }
  // Whoever stopped it, or asked for another, is already seeing to that.
  if (wanted !== url) return "replaced";
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || "رفوف",
      artist: "رفوف · rofoof",
      artwork: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    });
  }
  // An opening is a greeting: it begins at once. Background music eases in.
  fadeTo(loud, loop ? 900 : 80);
  return "playing";
}

function silence() {
  wanted = "";
  if (!audio || audio.paused) return;
  const el = audio;
  leave();
  fadeTo(0, 350, () => el.pause());
}

export const player = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  isPlaying: () => playing,
  /** Whether this very track is on, or about to be. A file that failed to load
   *  after play() leaves the element neither paused nor playing. */
  isOn: (url: string) => wanted === url && !!audio && !audio.paused && !audio.error,
  /** Told the address of each track that plays to its end. */
  onEnded(fn: (url: string) => void) {
    endings.add(fn);
    return () => {
      endings.delete(fn);
    };
  },

  /** Whether this customer has turned music off. */
  isOff(): boolean {
    if (off === null) {
      try {
        off = localStorage.getItem(PREF_KEY) === "off";
      } catch {
        off = false;
      }
    }
    return off;
  },
  setOff(next: boolean) {
    off = next;
    invited = !next;
    try {
      localStorage.setItem(PREF_KEY, next ? "off" : "on");
    } catch {
      /* storage blocked: the choice lasts as long as the page */
    }
    notify();
  },
  /** Whether this visitor asked their phone to spare their data, and hasn't
   *  asked for music since. */
  isSparing: () =>
    !invited && !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData,

  /* ------------------------------ the page's ------------------------------ */

  /** Load a track now, so the tap that may start it is answered at once. */
  async warm(url: string) {
    await learnVolume();
    if (audio?.src) return;
    const { el, level: l } = element();
    l.prepare();
    el.preload = "auto";
    el.src = url;
  },
  /** Load the start of the track that follows this one. */
  warmNext(url: string) {
    if (ahead?.src === url || audio?.src === url) return;
    ahead = new Audio();
    ahead.preload = "auto";
    ahead.src = url;
  },
  async play(track: PlayerTrack): Promise<Outcome> {
    if (front) {
      behind = { track, at: 0 };
      return "waiting";
    }
    return start(track);
  },
  stop() {
    if (front) behind = null;
    else silence();
  },

  /* ----------------------- a product's, over the page's ---------------------- */

  async playOver(track: PlayerTrack): Promise<Outcome> {
    if (!front && audio && !audio.paused && now) behind = { track: now, at: audio.currentTime };
    front = true;
    return start(track);
  },
  /** The product's track stops; the page's stays waiting for the window to close. */
  silence,
  /** The window closed: pick the page's music up where it was. */
  giveBack() {
    if (!front) return;
    front = false;
    const next = behind;
    behind = null;
    if (next && !player.isOff()) void start(next.track, next.at);
    else silence();
  },

  /** Paused while the shop is in the background; true if there was music. */
  hold(): boolean {
    if (!audio || audio.paused) return false;
    audio.pause();
    return true;
  },
  resume() {
    level?.wake();
    audio?.play().catch(() => {});
  },
};
