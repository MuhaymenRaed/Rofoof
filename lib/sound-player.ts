/**
 * The shop's one music player, behind the music of the pages
 * (components/sections/section-sound.tsx) and a product's own
 * (components/layout/product-sound.tsx).
 *
 * It has two decks, as a DJ does: what is playing carries on until the next
 * track has really begun, however slow the line, and only then gives way to it.
 * The deck that rests keeps the track it had, or loads the one that comes next,
 * so going back and moving on are both answered at once.
 *
 * Two audio elements for the life of the app: iOS only lets an element play
 * unprompted after a tap has started it once, so a new element per page would
 * fall silent again on every page. They live outside React for the same reason —
 * pages come and go, the music doesn't.
 */

import { giveUpOnGain, learnVolume, levelOf, type Level } from "./loudness";
import { savesData } from "./platform";

/** localStorage: "off" once a customer has turned music off, on every page. */
const PREF_KEY = "rofoof.sound";
/** How long a track takes to give way, to another or to silence. */
const FADE_MS = 350;
/** Seconds to wait before a track the line broke off is asked for again. */
const WAITS = [0, 1, 2, 4, 8, 15, 30, 60];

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

interface Deck {
  el: HTMLAudioElement;
  level: Level;
  /** the file in it, "" for none */
  url: string;
  /** what it was last asked to play */
  track: PlayerTrack | null;
  /** from the moment it is heard until it stops */
  live: boolean;
  /** a tap has let go of it: see letGo() */
  free: boolean;
  /** ends the change of loudness under way */
  still: () => void;
}

/** The deck with what should be playing, and the other one. */
let main: Deck | null = null;
let spare: Deck | null = null;
/** What should be playing: a slow start that is no longer wanted stays silent. */
let wanted = "";
let now: PlayerTrack | null = null;
/** The track to load as soon as a deck is free for it. */
let next = "";
let off: boolean | null = null;
/** They pressed the button for music themselves, this visit. */
let invited = false;
/** A product's window is open and playing over the page. */
let front = false;
/** The page's own music meanwhile, and whether it carries on or begins. */
let behind: { track: PlayerTrack; goOn: boolean } | null = null;
/** Where each track was left, to carry on from there. */
const places = new Map<string, number>();
/** Files that wouldn't open: asked for past the browser's own copy from then on. */
const refused = new Set<string>();
/** How many of the waits are used up, and when the music last came back. */
let used = 0;
let mended = 0;
const listeners = new Set<() => void>();
const endings = new Set<(url: string) => void>();

const notify = () => listeners.forEach((fn) => fn());
/** Heard, or only waiting for more of its file. */
const sounds = (deck: Deck) => deck.live && !deck.el.paused;

/** A new element for a deck. Whatever its last one still has to say is ignored. */
function fit(deck: Deck): Deck {
  const el = new Audio();
  // Not a byte of music until it is wanted.
  el.preload = "none";
  const turn = (live: boolean) => () => {
    if (deck.el !== el) return;
    deck.live = live;
    deck.free ||= live;
    notify();
  };
  el.addEventListener("playing", turn(true));
  for (const ev of ["pause", "ended", "error", "emptied"]) el.addEventListener(ev, turn(false));
  el.addEventListener("ended", () => {
    // A product's own track is no business of the page's.
    if (deck.el === el && deck === main && !front) endings.forEach((fn) => fn(deck.url));
  });
  el.addEventListener("error", () => {
    if (deck.el !== el) return;
    const { url, track } = deck;
    // Of no use as it is: whoever wants the track next loads it again.
    deck.url = "";
    // The line gave out under it. One that never opened is start()'s to deal with.
    if (el.paused || el.error?.code !== MediaError.MEDIA_ERR_NETWORK) return;
    places.set(url, el.currentTime);
    if (deck === main && wanted === url && track) void carryOn(track);
  });
  return Object.assign(deck, { el, level: levelOf(el), url: "", track: null, live: false, free: false });
}

function pair(): [Deck, Deck] {
  if (!main || !spare) {
    main = fit({ still: () => {} } as Deck);
    spare = fit({ still: () => {} } as Deck);
    // Safari: play along with whatever the customer is already listening to, and
    // respect the phone's silent switch.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "ambient";
  }
  return [main, spare];
}

function fade(deck: Deck, to: number, ms: number, done?: () => void) {
  deck.still();
  const { level } = deck;
  const from = level.get();
  const begun = performance.now();
  const id = window.setInterval(() => {
    const k = Math.min(1, (performance.now() - begun) / ms);
    level.set(from + (to - from) * k);
    if (k < 1) return;
    window.clearInterval(id);
    done?.();
  }, 20);
  deck.still = () => window.clearInterval(id);
}

/** Stop a deck where it is. It keeps its file, to carry on from there. */
function rest(deck: Deck) {
  deck.still();
  // One that was only loaded ahead stands at its start: no reason to forget
  // where it was really left.
  if (deck.url && deck.el.currentTime > 0) places.set(deck.url, deck.el.currentTime);
  deck.el.pause();
}

/** Let what a deck plays die away. One that hasn't begun yet just doesn't. */
function hush(deck: Deck) {
  if (!sounds(deck)) return rest(deck);
  fade(deck, 0, FADE_MS, () => {
    rest(deck);
    loadNext();
  });
}

/**
 * Put a file in a deck. Only its beginning is fetched until it plays: 0.1 MB in
 * Chrome, enough to answer a press at once. Left to itself ("auto") Chrome takes
 * 2.6 MB of a track that may never be heard, while the photos wait.
 */
function load(deck: Deck, url: string) {
  rest(deck);
  // Before the file: an iPhone's sound is led through a gain, which must be
  // allowed to read it.
  deck.level.prepare();
  deck.el.preload = "metadata";
  deck.el.src = refused.has(url) ? `${url}?retry=1` : url;
  deck.url = url;
}

/** The start of what comes next, so there is no gap before it. */
function loadNext() {
  if (!next || !main || !spare?.el.paused) return;
  const url = next;
  next = "";
  if (main.url !== url && spare.url !== url) load(spare, url);
}

/**
 * Safari lets a page start an element by itself only once a tap has started it,
 * each element separately. So the tap that starts the first track touches the
 * other deck as well, which makes no sound of it.
 */
function letGo(deck: Deck) {
  if (deck.free || !deck.el.paused || navigator.userActivation?.isActive === false) return;
  // An older Safari doesn't say whether this is a tap at all: then again next time.
  deck.free = !!navigator.userActivation;
  if (!deck.url) {
    deck.el.load();
    return;
  }
  deck.el.play().catch(() => {});
  deck.el.pause();
}

/** Play a track. `goOn`: from where it stopped, even one that starts over. */
async function start(track: PlayerTrack, goOn = false): Promise<Outcome> {
  const { url, loop, title } = track;
  wanted = url;
  now = track;
  next = "";
  const both = pair();
  // The deck that has the file; else one with nothing to lose, else a silent one;
  // with both in use, the one on its way out.
  const deck =
    both.find((d) => d.url === url) ?? both.find((d) => !d.url) ?? both.find((d) => !sounds(d)) ?? both[1];
  const other = deck === both[0] ? both[1] : both[0];
  [main, spare] = [deck, other];

  letGo(other);
  // Whatever was about to begin there isn't wanted any more.
  if (!sounds(other)) rest(other);
  deck.still();
  deck.level.wake();
  if (deck.url !== url) load(deck, url);
  const on = sounds(deck);
  if (!on) {
    deck.level.set(0);
    // Background music picks up where it was left; a greeting starts at its start.
    const place = loop || goOn ? (places.get(url) ?? 0) : 0;
    if (Math.abs(deck.el.currentTime - place) > 0.5) deck.el.currentTime = place;
  }
  deck.track = track;
  deck.el.loop = loop;

  try {
    await deck.el.play();
  } catch (e) {
    const why = e instanceof DOMException ? e.name : "";
    // Another was asked for, or the shop went into the background meanwhile.
    if (wanted !== url || main !== deck || why === "AbortError") return "replaced";
    if (why === "NotAllowedError") {
      if (!sounds(other)) return "blocked";
      // Safari, and no tap has reached this deck: the one that is playing may
      // change its file, so it takes this one over.
      deck.url = "";
      load(other, url);
      return start(track, goOn);
    }
    // An iPhone that won't take the file through a gain still plays it plainly.
    if (deck.level.led()) {
      giveUpOnGain();
      fit(deck);
      return start(track, goOn);
    }
    deck.url = "";
    // Edge may refuse a track it already has the beginning of. Once more, afresh.
    if (!refused.has(url)) {
      refused.add(url);
      return start(track, goOn);
    }
    // What was on stays on.
    if (sounds(other) && other.track) {
      [main, spare] = [other, deck];
      wanted = other.url;
      now = other.track;
    }
    return "failed";
  }
  // Whoever stopped it, or asked for another, is already seeing to that.
  if (wanted !== url || main !== deck) return "replaced";
  if ("mediaSession" in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: title || "رفوف",
      artist: "رفوف · rofoof",
      artwork: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    });
  }
  // Over other music it comes in as that goes; out of silence background music
  // eases in, and an opening, being a greeting, begins at once.
  fade(deck, track.volume / 100, on || sounds(other) ? FADE_MS : loop ? 700 : 80);
  hush(other);
  loadNext();
  return "playing";
}

/** This long, or until the phone says the connection is back. */
function untilTheLineIsBack(seconds: number): Promise<void> {
  return new Promise((done) => {
    const end = () => {
      window.clearTimeout(id);
      window.removeEventListener("online", end);
      done();
    };
    const id = window.setTimeout(end, seconds * 1000);
    window.addEventListener("online", end);
  });
}

/**
 * Play on from where the line broke a track off. A browser gives a file up after
 * a while and leaves silence; this asks again, less and less often, until the
 * music is back or something else is wanted.
 */
async function carryOn(track: PlayerTrack) {
  // Broken off again at once is still the same trouble.
  if (performance.now() - mended > 30_000) used = 0;
  while (used < WAITS.length) {
    await untilTheLineIsBack(WAITS[used++]);
    // In the background it waits for them to come back: see resume().
    if (wanted !== track.url || document.hidden) return;
    if ((await start(track, true)) === "failed") continue;
    mended = performance.now();
    return;
  }
}

/** Play what was asked for. If nobody answers at all, it begins once the line is back. */
async function ask(track: PlayerTrack): Promise<Outcome> {
  const result = await start(track);
  // A host that does answer means the file itself is no good: asking again won't help.
  if (result === "failed") void fetch(track.url, { method: "HEAD", mode: "no-cors" }).catch(() => carryOn(track));
  return result;
}

function silence() {
  wanted = next = "";
  for (const deck of [main, spare]) if (deck) hush(deck);
}

export const player = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  /** Whether there is music; with an address, whether it is that track's. */
  isPlaying: (url?: string): boolean =>
    url === undefined ? !!main?.live || !!spare?.live : !!main?.live && main.url === url,
  /** Whether this very track is on, or about to be. A file that failed to load
   *  after play() leaves the element neither paused nor playing. */
  isOn: (url: string): boolean => wanted === url && main?.url === url && !main.el.paused && !main.el.error,
  /** Told the address of each of the page's tracks that plays to its end. */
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
  isSparing: () => !invited && savesData(),

  /* ------------------------------ the page's ------------------------------ */

  /** Load the start of a track now, so the tap that may play it is answered at once. */
  async warm(url: string) {
    await learnVolume();
    const [deck] = pair();
    if (!deck.url) load(deck, url);
  },
  /** Load the start of the track that follows this one, once there is a deck for it. */
  warmNext(url: string) {
    next = url;
    loadNext();
  },
  /** The same for one they may well pick, if a deck is empty. */
  warmMaybe(url: string) {
    const both = pair();
    const deck = both.find((d) => !d.url);
    if (deck && both.every((d) => d.url !== url)) load(deck, url);
  },
  async play(track: PlayerTrack): Promise<Outcome> {
    if (front) {
      behind = { track, goOn: false };
      return "waiting";
    }
    return ask(track);
  },
  stop() {
    if (front) behind = null;
    else silence();
  },

  /* ----------------------- a product's, over the page's ---------------------- */

  async playOver(track: PlayerTrack): Promise<Outcome> {
    if (!front) behind = wanted && now && main && !main.el.paused ? { track: now, goOn: true } : null;
    front = true;
    return ask(track);
  },
  /** The product's track stops; the page's stays waiting for the window to close. */
  silence,
  /** The window closed: pick the page's music up where it was. */
  giveBack() {
    if (!front) return;
    front = false;
    const back = behind;
    behind = null;
    // The window's own goes with it, however long the page's takes to come.
    silence();
    if (back && !player.isOff()) void start(back.track, back.goOn);
  },

  /** Paused while the shop is in the background; true if there was music. */
  hold(): boolean {
    const on = !!main && !main.el.paused;
    for (const deck of [main, spare]) if (deck) rest(deck);
    return on;
  },
  async resume() {
    const track = wanted ? now : null;
    if (track && (await start(track, true)) === "failed") void carryOn(track);
  },
};
