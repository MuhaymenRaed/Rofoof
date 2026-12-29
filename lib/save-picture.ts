import { isIos } from "@/lib/platform";
import { triggerDownload } from "@/lib/zip";

/**
 * Save a picture made in the browser.
 *
 * An iPhone keeps pictures through its share sheet ("Save Image"), which it opens
 * only in answer to a tap. False means that the tap which asked for the picture
 * is too long ago by now: the next one will do.
 */
export async function savePicture(blob: Blob, filename: string): Promise<boolean> {
  const files = [new File([blob], filename, { type: blob.type })];
  if (isIos() && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return true;
    } catch (error) {
      const why = error instanceof DOMException ? error.name : "";
      if (why === "NotAllowedError") return false;
      // They closed the sheet: that was their answer.
      if (why === "AbortError") return true;
    }
  }
  triggerDownload(blob, filename);
  return true;
}
