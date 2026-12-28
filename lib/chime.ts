import { isIos } from "./platform";
import { player } from "./sound-player";

/**
 * The sound of a notification while the shop is open: two soft notes, made on
 * the spot, so there is nothing to download. With the shop closed the phone
 * plays its own; a website can't choose that one.
 */

type Ctx = AudioContext;
let context: Ctx | null = null;
let lastRang = 0;
let resting = 0;

/** High then higher, a fourth apart. */
const NOTES = [
  { hz: 880, at: 0 },
  { hz: 1174.7, at: 0.13 },
];
const LENGTH = 0.9;

function ready(): Ctx | null {
  try {
    context ??= new AudioContext();
    return context;
  } catch {
    return null;
  }
}

/** Let go of the phone's sound output between rings. */
function rest(ctx: Ctx, ms: number) {
  window.clearTimeout(resting);
  resting = window.setTimeout(() => void ctx.suspend().catch(() => {}), ms);
}

/**
 * An iPhone lets a page make a sound later only if it made one in a tap: this
 * uses the first tap for that, silently. Other browsers need only the tap.
 */
export function readyChime(): () => void {
  if (!isIos()) return () => {};
  const events = ["touchend", "click", "keydown"] as const;
  const stop = () => events.forEach((ev) => document.removeEventListener(ev, first, true));
  function first() {
    stop();
    const ctx = ready();
    if (!ctx) return;
    void ctx.resume().catch(() => {});
    rest(ctx, 300);
  }
  events.forEach((ev) => document.addEventListener(ev, first, { capture: true, passive: true }));
  return stop;
}

/** Ring. False if it couldn't: the music is turned off, or nothing was tapped yet. */
export function chime(): boolean {
  if (player.isOff()) return false;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
  // A message and the bell's own news of it arrive together: one ring for both.
  if (Date.now() - lastRang < 5000) return true;
  const ctx = ready();
  if (!ctx) return false;
  void ctx.resume().catch(() => {});
  const start = ctx.currentTime + 0.03;
  for (const { hz, at } of NOTES) {
    // The note, and a quieter one an octave up that dies away sooner: a small bell.
    for (const [ratio, loud, length] of [
      [1, 0.13, LENGTH],
      [2, 0.035, LENGTH * 0.45],
    ]) {
      const tone = ctx.createOscillator();
      const level = ctx.createGain();
      tone.frequency.value = hz * ratio;
      level.gain.setValueAtTime(0, start + at);
      level.gain.linearRampToValueAtTime(loud, start + at + 0.012);
      level.gain.exponentialRampToValueAtTime(0.0001, start + at + length);
      tone.connect(level).connect(ctx.destination);
      tone.start(start + at);
      tone.stop(start + at + length + 0.05);
    }
  }
  lastRang = Date.now();
  rest(ctx, 1500);
  return true;
}
