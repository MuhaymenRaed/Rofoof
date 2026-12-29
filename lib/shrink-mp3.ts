import { createMp3Encoder } from "wasm-media-encoders";

/**
 * An admin's mp3, made lighter before it is stored.
 *
 * Tracks arrive at 192 or 320 kbps, often with a cover picture inside: several
 * megabytes, of which every customer's phone has to fetch a good part before the
 * first note. Behind a shop, at half its strength, 96 kbps sounds the same and
 * is there in half the time.
 *
 * Done once, in the admin's browser, like the photos (lib/webp.ts), and loaded
 * only when a file is picked. Whatever goes wrong here leaves the sound as it was.
 */

/** By the number of channels: one needs less for the same sound. */
const KBPS = { 1: 64, 2: 96 } as const;
/** A file this light would lose sound to another encoding and save next to nothing. */
const LIGHT_KBPS = 115;
/** Longer than this, the samples alone could fill a phone's memory. */
const MAX_SECONDS = 15 * 60;
/** Samples encoded at a time: under a second of sound. */
const BLOCK = 1152 * 32;

/** The sound without the tags around it: a cover picture can outweigh a minute of music. */
async function withoutTags(file: Blob): Promise<Blob> {
  const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
  let from = 0;
  if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) {
    // The size leaves out the header itself, and a footer when there is one.
    from = 10 + ((head[6] << 21) | (head[7] << 14) | (head[8] << 7) | head[9]) + (head[5] & 0x10 ? 10 : 0);
    const [a, b] = new Uint8Array(await file.slice(from, from + 2).arrayBuffer());
    // Only when a frame follows it: a tag that lies about its size stays.
    if (a !== 0xff || (b & 0xe0) !== 0xe0) from = 0;
  }
  const tail = new Uint8Array(await file.slice(-128).slice(0, 3).arrayBuffer());
  const tagged = tail[0] === 0x54 && tail[1] === 0x41 && tail[2] === 0x47;
  return file.slice(from, tagged ? file.size - 128 : file.size, "audio/mpeg");
}

/** How long it plays, as the browser reads it; 0 when it can't say. */
function secondsOf(sound: Blob): Promise<number> {
  return new Promise((resolve) => {
    const el = new Audio();
    const url = URL.createObjectURL(sound);
    const done = (seconds: number) => {
      window.clearTimeout(late);
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(seconds) ? seconds : 0);
    };
    const late = window.setTimeout(() => done(0), 8000);
    el.preload = "metadata";
    el.onloadedmetadata = () => done(el.duration);
    el.onerror = () => done(0);
    el.src = url;
  });
}

const breathe = () => new Promise<void>((resolve) => window.setTimeout(resolve));

async function encode(sound: AudioBuffer, onProgress: (fraction: number) => void): Promise<Blob> {
  const channels = sound.numberOfChannels === 1 ? 1 : 2;
  const samples = Array.from({ length: channels }, (_, i) => sound.getChannelData(i));
  const encoder = await createMp3Encoder();
  encoder.configure({ sampleRate: sound.sampleRate, channels, bitrate: KBPS[channels] });

  const parts: BlobPart[] = [];
  let busySince = performance.now();
  for (let at = 0; at < sound.length; at += BLOCK) {
    // What it returns is its own memory, used again by the next call: so a copy.
    parts.push(encoder.encode(samples.map((s) => s.subarray(at, at + BLOCK))).slice());
    // The screen gets its turn. In a tab nobody looks at, turns come a second
    // apart, so there it works on for longer.
    if (performance.now() - busySince < (document.hidden ? 1000 : 24)) continue;
    onProgress(at / sound.length);
    await breathe();
    busySince = performance.now();
  }
  parts.push(encoder.finalize().slice());
  return new Blob(parts, { type: "audio/mpeg" });
}

export async function shrinkMp3(file: File, onProgress: (fraction: number) => void): Promise<Blob> {
  let sound: Blob = file;
  try {
    sound = await withoutTags(file);
    const seconds = await secondsOf(sound);
    if (seconds > MAX_SECONDS || (seconds && (sound.size * 8) / seconds / 1000 <= LIGHT_KBPS)) return sound;
    // An offline context reads the file without asking for the phone's sound output.
    const decoded = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await sound.arrayBuffer());
    const lighter = await encode(decoded, onProgress);
    return lighter.size < sound.size * 0.9 ? lighter : sound;
  } catch (error) {
    console.error("[audio] not made lighter:", error);
    return sound;
  }
}
