/**
 * The shop's one music player, behind the page's music
 * (components/sections/section-sound.tsx) and a product's own
 * (components/layout/product-sound.tsx).
 *
 * One audio element for the life of the app: iOS only lets an element play
 * unprompted after a tap has started it once, so a new element per page would
 * fall silent again on every page. It lives outside React for the same reason —
 * pages come and go, the music element doesn't.
 */

/** localStorage: "off" once a customer has turned music off, on every page. */
const PREF_KEY = "rofoof.sound";
const VOLUME = 0.6;

interface Track {
  src: string;
  loop: boolean;
  title: string;
}
/** "blocked": the browser wants a tap first. "failed": this file won't play.
 *  "waiting": a product's window has the player; this follows when it closes. */
type Outcome = "playing" | "blocked" | "failed" | "waiting";

let audio: HTMLAudioElement | null = null;
/** What should be playing: a slow start that is no longer wanted stays silent. */
let wanted = "";
let now: Track | null = null;
let playing = false;
let off: boolean | null = null;
let cancelFade = () => {};
/** A product's window is open and playing over the page. */
let front = false;
/** The page's own music meanwhile, and where it had got to. */
let behind: { track: Track; at: number } | null = null;
const listeners = new Set<() => void>();
const endings = new Set<(src: string) => void>();

const notify = () => listeners.forEach((fn) => fn());
function setPlaying(next: boolean) {
  if (playing === next) return;
  playing = next;
  notify();
}

function element(): HTMLAudioElement {
  if (audio) return audio;
  const el = new Audio();
  audio = el;
  // Not a byte of music until it is about to play.
  el.preload = "none";
  el.addEventListener("playing", () => setPlaying(true));
  for (const ev of ["pause", "ended", "error"]) el.addEventListener(ev, () => setPlaying(false));
  el.addEventListener("ended", () => endings.forEach((fn) => fn(el.src)));
  // Safari: play along with whatever the customer is already listening to, and
  // respect the phone's silent switch.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "ambient";
  return el;
}

/** Volume is read-only on iOS, where a fade is simply instant. */
function fadeTo(el: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  cancelFade();
  const from = el.volume;
  const begun = performance.now();
  const id = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - begun) / ms);
    el.volume = from + (to - from) * k;
    if (k < 1) return;
    window.clearInterval(id);
    done?.();
  }, 40);
  cancelFade = () => window.clearInterval(id);
}

async function start(track: Track, at = 0): Promise<Outcome> {
  const { src, loop, title } = track;
  wanted = src;
  now = track;
  const el = element();
  if (el.src === src && !el.paused) {
    // Already on, perhaps on its way out: bring it back rather than restart.
    el.loop = loop;
    fadeTo(el, VOLUME, 300);
    return "playing";
  }
  cancelFade();
  if (el.src !== src) el.src = src;
  el.loop = loop;
  el.volume = 0;
  if (at > 0) el.currentTime = at;
  try {
    await el.play();
  } catch (e) {
    return e instanceof DOMException && e.name === "NotAllowedError" ? "blocked" : "failed";
  }
  // Stopped, or another track asked for, while this one was loading: whoever
  // did that is already seeing to it.
  if (wanted !== src) return "failed";
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || "رفوف",
      artist: "رفوف · rofoof",
      artwork: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    });
  }
  fadeTo(el, VOLUME, 900);
  return "playing";
}

function silence() {
  wanted = "";
  const el = audio;
  if (el && !el.paused) fadeTo(el, 0, 350, () => el.pause());
}

/** Whether this visitor asked their phone to spare their data. */
export const savingData = () =>
  !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

export const player = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  isPlaying: () => playing,
  /** The track loaded, playing or not. */
  current: () => audio?.src ?? "",
  /** Told the address of each track that plays to its end. */
  onEnded(fn: (src: string) => void) {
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
    try {
      localStorage.setItem(PREF_KEY, next ? "off" : "on");
    } catch {
      /* storage blocked: the choice lasts as long as the page */
    }
    notify();
  },

  /* ------------------------------ the page's ------------------------------ */

  async play(src: string, loop: boolean, title: string): Promise<Outcome> {
    const track = { src, loop, title };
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

  async playOver(src: string, title: string): Promise<Outcome> {
    if (!front && audio && !audio.paused && now) behind = { track: now, at: audio.currentTime };
    front = true;
    return start({ src, loop: false, title });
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
    audio?.play().catch(() => {});
  },
};
