"use client";

import { signAudioUploadAction } from "@/lib/actions/upload";
import { IMAGE_CACHE_CONTROL } from "@/lib/media-limits";
import { MAX_AUDIO_BYTES } from "@/lib/sections";

/**
 * An mp3 by its bytes, not its name: an ID3 tag, or an MPEG layer III frame. A
 * renamed m4a or wav would upload happily and then never play for anybody.
 */
async function isMp3(file: File): Promise<boolean> {
  const b = new Uint8Array(await file.slice(0, 3).arrayBuffer());
  const tagged = b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33;
  const frame = b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) === 0x02;
  return tagged || frame;
}

/** What it is at: making the file lighter comes first, then sending it. */
export type AudioStep = "shrink" | "upload";

/** What an admin may pick. What is stored is lighter, and has its own limit. */
const MAX_PICKED_BYTES = 40 * 1024 * 1024;

/**
 * Store a section's music from the admin's device, made lighter on the way
 * (lib/shrink-mp3.ts), and return its URL and how much there is of it now.
 *
 * XMLHttpRequest rather than fetch for one reason: it reports progress, and a
 * few megabytes on mobile data is long enough to look broken without it.
 */
export async function uploadAudio(
  file: File,
  onProgress: (step: AudioStep, fraction: number) => void,
): Promise<{ ok: true; url: string; bytes: number } | { ok: false; error: "bad_audio" | "upload_failed" }> {
  if (file.size > MAX_PICKED_BYTES || !(await isMp3(file))) return { ok: false, error: "bad_audio" };

  onProgress("shrink", 0);
  // Not loading the encoder is no reason to turn the file down. The question
  // about `window` is for the bundler: without it the server's build carries the
  // encoder as well, and a Worker may only be so large.
  const sound: Blob =
    typeof window === "undefined"
      ? file
      : await import("@/lib/shrink-mp3").then(
          (m) => m.shrinkMp3(file, (fraction) => onProgress("shrink", fraction)),
          () => file,
        );
  if (sound.size > MAX_AUDIO_BYTES) return { ok: false, error: "bad_audio" };

  onProgress("upload", 0);
  const signed = await signAudioUploadAction({ size: sound.size });
  if (!signed.ok) return { ok: false, error: "upload_failed" };

  const stored = await new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signed.uploadUrl);
    // Both are what the server signed or set; see lib/actions/upload.ts.
    xhr.setRequestHeader("Content-Type", "audio/mpeg");
    xhr.setRequestHeader("Cache-Control", `public, max-age=${IMAGE_CACHE_CONTROL}, immutable`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress("upload", e.loaded / e.total);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(sound);
  });
  return stored ? { ok: true, url: signed.publicUrl, bytes: sound.size } : { ok: false, error: "upload_failed" };
}
