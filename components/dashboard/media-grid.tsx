"use client";

import { useRef, useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { Plus, Star, X } from "@/components/icons";

/**
 * A row of uploaded pictures the admin can add to, reorder and remove. Files go
 * to storage as soon as they are picked, a few at a time, and only their URLs
 * are saved with the form, so "Save" itself is instant.
 *
 * `cover` marks the first picture and lets any other take its place; `shapes`
 * draws them whole, on a checkerboard, so transparency is something you see.
 */
export function MediaGrid({
  urls,
  onChange,
  upload,
  max,
  cover = false,
  shapes = false,
  onBusy,
}: {
  urls: string[];
  /** a setter, not a value: uploads finish one by one, each onto the latest list */
  onChange: (update: (prev: string[]) => string[]) => void;
  /** store one file and return its URL, or null when it didn't work */
  upload: (file: File) => Promise<string | null>;
  max: number;
  cover?: boolean;
  shapes?: boolean;
  onBusy?: (busy: boolean) => void;
}) {
  const { t } = useCatalog();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [failed, setFailed] = useState(false);
  /** batches still going up: a second one can be picked while the first runs */
  const batches = useRef(0);
  const room = max - urls.length - uploading;

  async function add(files: File[]) {
    const queue = files.slice(0, room);
    if (queue.length === 0) return;
    setFailed(false);
    setUploading((n) => n + queue.length);
    // Said when uploading starts and ends, never from an effect: the caller
    // answers with a new state, and with a new `onBusy` in every render the two
    // would keep each other going for as long as the window is open.
    batches.current += 1;
    onBusy?.(true);
    // Two at a time: enough to keep a phone's connection busy, not choked.
    const worker = async () => {
      for (let f = queue.shift(); f; f = queue.shift()) {
        const url = await upload(f).catch(() => null);
        if (url) onChange((prev) => [...prev, url].slice(0, max));
        else setFailed(true);
        setUploading((n) => n - 1);
      }
    };
    await Promise.all([worker(), worker()]);
    batches.current -= 1;
    if (batches.current === 0) onBusy?.(false);
  }

  return (
    <div>
      <input
        ref={input}
        type="file"
        accept={shapes ? "image/png,image/webp" : "image/*"}
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          void add(files);
        }}
      />
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {urls.map((url, i) => (
          <div key={url} className="group relative">
            <span
              className={`relative block aspect-square overflow-hidden rounded-xl border border-line-2 ${shapes ? "checker p-2" : "bg-surface-2"}`}
            >
              <span className="relative block h-full w-full">
                <RetryImage src={url} alt="" fill sizes="112px" className={shapes ? "object-contain" : "object-cover"} />
              </span>
            </span>
            <button
              type="button"
              onClick={() => onChange((prev) => prev.filter((u) => u !== url))}
              aria-label={t("cart.remove")}
              className="tap absolute -end-1.5 -top-1.5 grid h-7 w-7 place-items-center rounded-full border border-line-2 bg-surface text-ink-2 shadow-sm transition hover:text-red-500"
            >
              <X size={13} />
            </button>
            {cover &&
              (i === 0 ? (
                <span className="absolute inset-x-1 bottom-1 rounded-md bg-black/65 py-0.5 text-center text-[9px] font-bold text-white">
                  {t("dash.media.cover")}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onChange((prev) => [url, ...prev.filter((u) => u !== url)])}
                  aria-label={t("dash.media.makeCover")}
                  title={t("dash.media.makeCover")}
                  className="tap absolute bottom-1 start-1 grid h-7 w-7 place-items-center rounded-full bg-black/55 text-white transition hover:bg-amber-500"
                >
                  <Star size={12} />
                </button>
              ))}
          </div>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <span key={`up-${i}`} aria-hidden="true" className="grid aspect-square place-items-center rounded-xl border border-line-2 bg-surface-2">
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-brand" />
          </span>
        ))}
        {room > 0 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="tap grid aspect-square place-items-center rounded-xl border-2 border-dashed border-line p-1 text-center text-[10px] font-bold text-ink-3 transition hover:border-brand hover:text-brand"
          >
            <span className="grid place-items-center gap-1">
              <Plus size={18} />
              {t(shapes ? "dash.sections.shape" : "dash.media.add")}
            </span>
          </button>
        )}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-[11px] font-bold text-red-500">
          {t("dash.media.failed")}
        </p>
      )}
    </div>
  );
}
