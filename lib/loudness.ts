/**
 * How loud an audio element plays, on phones that won't be told.
 *
 * An iPhone plays every file at full strength whatever `volume` says, so there
 * the sound is led through a Web Audio gain instead. That needs a file the page
 * may read (the media host answers with CORS for the shop's own addresses): one
 * that isn't fails to load, and the caller goes back to a plain element.
 */

/** Undefined until volumeWorks() has had its answer. */
let fixed: boolean | undefined;
let asked: Promise<void> | undefined;

/**
 * Find out, once, whether this browser lets a page set the volume. Asked early
 * and never waited for in a tap: Safari takes the number and quietly puts the
 * old one back a moment later, so the answer isn't immediate.
 */
export function learnVolume(): Promise<void> {
  asked ??= new Promise((done) => {
    const probe = document.createElement("audio");
    probe.volume = 0.5;
    window.setTimeout(() => {
      fixed = probe.volume !== 0.5;
      done();
    }, 60);
  });
  return asked;
}

/** This phone's gain didn't work out: play files plainly from now on. */
export function giveUpOnGain() {
  fixed = false;
}

export interface Level {
  /** from 0 to 1 */
  get(): number;
  set(v: number): void;
  /** Lead the sound through a gain where one is needed. Before its file is set. */
  prepare(): void;
  /** Whether a gain carries the sound. */
  led(): boolean;
  /** Phones stop Web Audio with the page; only a tap may start it again. */
  wake(): void;
}

/** One for every element: a phone has only a few to give. */
let ctx: AudioContext | null = null;

export function levelOf(el: HTMLAudioElement): Level {
  let gain: GainNode | null = null;
  let value = el.volume;
  return {
    get: () => value,
    set(v) {
      value = v;
      if (gain) gain.gain.value = v;
      else el.volume = v;
    },
    prepare() {
      if (gain || !fixed) return;
      try {
        el.crossOrigin = "anonymous";
        ctx ??= new AudioContext();
        gain = ctx.createGain();
        gain.gain.value = value;
        ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination);
      } catch {
        gain = null;
        fixed = false;
      }
    },
    led: () => gain !== null,
    wake() {
      if (gain && ctx && ctx.state !== "running") ctx.resume().catch(() => {});
    },
  };
}
