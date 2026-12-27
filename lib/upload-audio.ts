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

/**
 * Store a section's music from the admin's device and return its URL.
 *
 * XMLHttpRequest rather than fetch for one reason: it reports progress, and a
 * few megabytes on mobile data is long enough to look broken without it.
 */
export async function uploadAudio(
  file: File,
  onProgress: (fraction: number) => void,
): Promise<{ ok: true; url: string } | { ok: false; error: "bad_audio" | "upload_failed" }> {
  if (file.size > MAX_AUDIO_BYTES || !(await isMp3(file))) return { ok: false, error: "bad_audio" };

  const signed = await signAudioUploadAction({ size: file.size });
  if (!signed.ok) return { ok: false, error: "upload_failed" };

  const stored = await new Promise<boolean>((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", signed.uploadUrl);
    // Both are what the server signed or set; see lib/actions/upload.ts.
    xhr.setRequestHeader("Content-Type", "audio/mpeg");
    xhr.setRequestHeader("Cache-Control", `public, max-age=${IMAGE_CACHE_CONTROL}, immutable`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => resolve(xhr.status >= 200 && xhr.status < 300);
    xhr.onerror = () => resolve(false);
    xhr.send(file);
  });
  return stored ? { ok: true, url: signed.publicUrl } : { ok: false, error: "upload_failed" };
}
