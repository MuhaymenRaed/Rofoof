"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { X, ChevronEnd, WifiOff, Refresh } from "@/components/icons";
import { useStore } from "@/components/providers/store-provider";
import { PhotoStrip } from "@/components/ui/photo-strip";
import { RetryImage } from "@/components/ui/retry-image";
import { useMouseDrag } from "@/lib/hooks/use-mouse-drag";
import { useOnline } from "@/lib/hooks/use-online";
import { useRetryingImage } from "@/lib/hooks/use-retrying-image";
import { prefersReducedMotion } from "@/lib/theme-swap";

const ROUND = "tap pointer-events-auto absolute top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white transition hover:bg-white/30";

/**
 * Full-screen image viewer: swipe, pull with the mouse, the arrow keys or the
 * arrows on screen to move between images; Esc or a tap beside the picture to
 * close. Arrows are always visible (never hover-only) so they work on phones.
 */
export function Lightbox({
  images,
  index,
  onIndex,
  onClose,
  alt = "",
}: {
  images: readonly string[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
  alt?: string;
}) {
  const { t, lang } = useStore();
  const count = images.length;

  // Bounded (no wrap): clamp to the first/last image so the ends are real ends.
  const go = useCallback(
    (delta: number) => {
      const next = index + delta;
      if (next >= 0 && next < count) onIndex(next);
    },
    [index, count, onIndex],
  );

  useEffect(() => {
    // Caught on the way down and kept: the window this opened over closes on Esc
    // as well, and one press shouldn't close both.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.stopPropagation();
      e.preventDefault();
      if (e.key === "Escape") onClose();
      // Towards the side the next picture is on: the left, in Arabic.
      else go((e.key === "ArrowLeft") === (lang === "ar") ? 1 : -1);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, go, lang]);

  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = before;
    };
  }, []);

  // The small ones follow along when there are too many to fit.
  const thumbs = useRef<HTMLDivElement>(null);
  useMouseDrag(thumbs);
  useEffect(() => {
    const row = thumbs.current;
    const thumb = row?.querySelector("[aria-current=true]");
    if (!row || !thumb || row.scrollWidth <= row.clientWidth) return;
    const [a, b] = [row.getBoundingClientRect(), thumb.getBoundingClientRect()];
    row.scrollBy({ left: b.left + b.width / 2 - (a.left + a.width / 2), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [index]);

  if (typeof document === "undefined" || count === 0) return null;

  // Hidden on the first image and on the last (no wrap), but never taken away: a
  // swipe may have begun on one. Each points outward, towards the side the other
  // picture comes from.
  const arrows = count > 1 && (
    <>
      <button
        type="button"
        onClick={() => go(-1)}
        aria-label={t("aria.prev")}
        className={`${ROUND} start-3 ${index > 0 ? "" : "invisible"}`}
      >
        <ChevronEnd size={20} className="rtl:rotate-180" />
      </button>
      <button
        type="button"
        onClick={() => go(1)}
        aria-label={t("aria.next")}
        className={`${ROUND} end-3 ${index < count - 1 ? "" : "invisible"}`}
      >
        <ChevronEnd size={20} className="ltr:rotate-180" />
      </button>
    </>
  );

  return createPortal(
    <div
      // `backdrop-in` rather than an inline fade: it carries the shared
      // duration and the `backwards` fill (see the note in globals.css).
      className="backdrop-in fixed inset-0 z-[90] flex flex-col bg-black/92"
      role="dialog"
      aria-modal="true"
      aria-label={alt}
    >
      {/* Top bar */}
      <div className="flex shrink-0 items-center justify-between p-4 text-white">
        <span className="rounded-full bg-white/12 px-3 py-1 text-xs font-bold tabular-nums">
          {index + 1} / {count}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("aria.close")}
          className="tap grid h-10 w-10 place-items-center rounded-full bg-white/12 transition hover:bg-white/25"
        >
          <X size={20} />
        </button>
      </div>

      {/* Stage — a tap beside the picture closes, one on it does not */}
      <div className={`relative min-h-0 flex-1 ${count > 1 ? "cursor-grab" : ""}`}>
        <PhotoStrip images={images} index={index} onIndex={onIndex} label={alt} over={arrows}>
          {(src, _, current) => (
            <div className="flex h-full justify-center px-3 pb-3" onClick={onClose}>
              <Shot src={src} alt={alt} current={current} />
            </div>
          )}
        </PhotoStrip>
      </div>

      {/* Thumbnail strip. The row inside is what is centred: centring the
          scroller's own content would put the first ones out of reach. */}
      {count > 1 && (
        <div ref={thumbs} className="no-scrollbar shrink-0 select-none overflow-x-auto overscroll-x-contain p-3">
          <div className="mx-auto flex w-max gap-2">
            {images.map((thumb, i) => (
              <button
                key={`${thumb}-${i}`}
                type="button"
                onClick={() => onIndex(i)}
                aria-label={`${i + 1}`}
                aria-current={i === index}
                className={`tap relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                  i === index ? "border-white" : "border-white/30 opacity-60 hover:opacity-100"
                }`}
              >
                <RetryImage src={thumb} alt="" fill sizes="56px" className="object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/**
 * One picture, full size. Until that has arrived the small copy of it stands in,
 * the same file as its thumbnail, so a swipe never brings in a black frame. The
 * full one is only fetched for a picture that has been stopped at.
 */
function Shot({ src: picture, alt, current }: { src: string; alt: string; current: boolean }) {
  const { t } = useStore();
  const online = useOnline();
  const [wanted, setWanted] = useState(current);
  if (current && !wanted) setWanted(true);
  const [loaded, setLoaded] = useState(false);
  const { src, failed, onError, retry } = useRetryingImage(picture);

  return (
    <div className="relative h-full w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
      {!failed && !loaded && (
        <>
          <RetryImage src={picture} alt="" fill sizes="56px" loading="eager" fallback={null} className="object-contain opacity-70" />
          <span className="absolute inset-0 grid place-items-center">
            <span className="h-8 w-8 animate-spin rounded-full border-2 border-white/25 border-t-white/80" />
          </span>
        </>
      )}
      {/* Retries exhausted. There's room here for the full explanation, and
          it's tuned for the dark backdrop rather than reusing the
          surface-toned notice the rest of the site shows. */}
      {failed && (
        <div className="absolute inset-0 grid animate-fade-in place-items-center px-6">
          <div className="flex max-w-xs flex-col items-center gap-3 text-center">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white/10">
              <WifiOff className="h-8 w-8 animate-pulse text-white/70 motion-reduce:animate-none" />
            </span>
            <p className="text-base font-bold text-white">{online ? t("net.imageFailed") : t("net.offline")}</p>
            <p className="text-[13px] leading-relaxed text-white/60">{online ? t("net.checkWeak") : t("net.checkOffline")}</p>
            <button
              type="button"
              onClick={retry}
              className="tap mt-1 inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/25"
            >
              <Refresh size={15} />
              {t("net.retry")}
            </button>
          </div>
        </div>
      )}
      {src && wanted && !failed && (
        <Image
          key={src}
          src={src}
          alt={alt}
          fill
          sizes="100vw"
          onLoad={() => setLoaded(true)}
          onError={onError}
          className={`object-contain transition-opacity duration-300 motion-reduce:transition-none ${loaded ? "opacity-100" : "opacity-0"}`}
          // Eager rather than the deprecated `priority` — the viewer only
          // exists once opened, so a preload hint would just duplicate the
          // request this <img> is already making.
          loading="eager"
        />
      )}
    </div>
  );
}
