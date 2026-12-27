/**
 * The shop's one music player, behind components/sections/section-sound.tsx.
 *
 * One audio element for the life of the app: iOS only lets an element play
 * unprompted after a tap has started it once, so a new element per page would
 * fall silent again on every page. It lives outside React for the same reason —
 * pages come and go, the music element doesn't.
 */

/** localStorage: "off" once a customer has turned music off, on every page. */
const PREF_KEY = "rofoof.sound";
const VOLUME = 0.6;

let audio: HTMLAudioElement | null = null;
/** What should be playing: a slow start that is no longer wanted stays silent. */
let wanted = "";
let playing = false;
let off: boolean | null = null;
let cancelFade = () => {};
const listeners = new Set<() => void>();

const notify = () => listeners.forEach((fn) => fn());
function setPlaying(next: boolean) {
  if (playing === next) return;
  playing = next;
  notify();
}

function element(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  // Not a byte of music until it is about to play.
  audio.preload = "none";
  audio.addEventListener("playing", () => setPlaying(true));
  for (const ev of ["pause", "ended", "error"]) audio.addEventListener(ev, () => setPlaying(false));
  // Safari: play along with whatever the customer is already listening to, and
  // respect the phone's silent switch.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "ambient";
  return audio;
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

  /** "blocked": the browser wants a tap first. "failed": this file won't play. */
  async play(src: string, loop: boolean, title: string): Promise<"playing" | "blocked" | "failed"> {
    wanted = src;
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
    try {
      await el.play();
    } catch (e) {
      return e instanceof DOMException && e.name === "NotAllowedError" ? "blocked" : "failed";
    }
    // Stopped, or another page's track asked for, while this one was loading:
    // whoever did that is already seeing to it.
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
  },

  stop() {
    wanted = "";
    const el = audio;
    if (el && !el.paused) fadeTo(el, 0, 350, () => el.pause());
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
