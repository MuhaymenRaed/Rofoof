"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useMouseDrag } from "@/lib/hooks/use-mouse-drag";
import { savesData } from "@/lib/platform";
import { prefersReducedMotion } from "@/lib/theme-swap";

/** Letting go faster than this (px per ms) turns the picture, however short the pull. */
const FLICK = 0.4;
/** So does pulling it further than this share of its width, however slowly. */
const TURN = 0.15;
/** Still for this long (ms), and the strip has come to rest. */
const REST = 160;
/** Sent to a picture, it gets there within this long (ms), or something stopped it. */
const ARRIVE = 1500;
/**
 * Chrome is told to stop at every picture (`snap-always`) and still flies past one
 * when the flick is quick. So there, a swipe can only land on the pictures beside
 * the one it starts from. Safari keeps to one by itself, and an older one jumps
 * when the places to land change.
 */
const OVERSHOOTS = typeof navigator !== "undefined" && navigator.vendor === "Google Inc.";

const isRtl = (el: HTMLElement) => getComputedStyle(el).direction === "rtl";

/**
 * Pictures side by side, one on screen at a time, that move with the hand: a
 * finger swipes them (the browser's own scrolling, so it stays smooth on a slow
 * phone), a mouse pulls them, and `index` slides them from outside.
 *
 * They lie in reading order, so the direction comes out right by itself: in
 * Arabic the next picture is on the left and comes in with a push to the right,
 * in English it is the other way round.
 *
 * Only the picture on screen is loaded at first; the ones beside it follow once
 * it has arrived (not for someone sparing their data), or as soon as a hand is on
 * the strip.
 *
 * What lies over the pictures (`over`: arrows, dots) is inside the strip too, and
 * stays put while they pass under it. Beside the strip, a finger that began on an
 * arrow moved nothing, and in Arabic Chrome took it for "back" and left the page.
 */
export function PhotoStrip({
  images,
  index,
  onIndex,
  label,
  over,
  children,
}: {
  images: readonly string[];
  index: number;
  onIndex: (i: number) => void;
  label: string;
  /** what stays put over the pictures; only what can be pressed takes the pointer */
  over?: React.ReactNode;
  /** one picture, filling its place; `current` is whether it is the one on screen */
  children: (src: string, i: number, current: boolean) => React.ReactNode;
}) {
  const count = images.length;
  const ref = useRef<HTMLDivElement>(null);
  /** the picture it shows, or is on its way to */
  const at = useRef(index);
  /** on its way somewhere it was sent: what it passes isn't news */
  const sent = useRef(false);
  const sentAt = useRef(0);
  /** a finger is on it */
  const touched = useRef(false);
  /** where a pull with the mouse began, while the button is down */
  const pulledFrom = useRef<number | null>(null);
  const timer = useRef(0);
  const tell = useRef(onIndex);
  useEffect(() => {
    tell.current = onIndex;
  });

  const [ready, setReady] = useState(false);
  const [seen, setSeen] = useState<ReadonlySet<number>>(() => new Set([index]));
  const wanted = (ready ? [index, index + 1, index - 1] : [index]).filter((i) => i >= 0 && i < count && !seen.has(i));
  if (wanted.length > 0) setSeen(new Set([...seen, ...wanted]));

  /** Let a swipe land beside picture `i` and no further: see OVERSHOOTS. */
  const hold = useCallback(
    (i: number) => {
      const row = ref.current?.firstElementChild;
      if (!OVERSHOOTS || !row) return;
      // The pictures come last, after what lies over them.
      for (const [k, slide] of [...row.children].slice(-count).entries())
        (slide as HTMLElement).style.scrollSnapAlign = Math.abs(k - i) > 1 ? "none" : "";
    },
    [count],
  );

  /** Say so when another picture has taken the screen. */
  const look = useCallback(() => {
    const el = ref.current;
    if (!el || sent.current || el.clientWidth === 0) return;
    // scrollLeft runs negative in Arabic; the distance is the same in both.
    const i = Math.round(Math.abs(el.scrollLeft) / (el.scrollWidth / count));
    if (i === at.current) return;
    at.current = i;
    tell.current(i);
  }, [count]);

  /** Once it is still: say where it is, and get ready for the next swipe. */
  const rest = useCallback(() => {
    const settle = () => {
      const el = ref.current;
      // Held by a hand isn't still; letting go comes back here.
      if (!el || touched.current || pulledFrom.current !== null) return;
      // Nor is it there yet: a busy phone says late how far it has come.
      const off = Math.abs(el.scrollLeft) - (el.scrollWidth / count) * at.current;
      if (sent.current && Math.abs(off) > 2 && performance.now() - sentAt.current < ARRIVE) {
        timer.current = window.setTimeout(settle, REST);
        return;
      }
      sent.current = false;
      look();
      hold(at.current);
      el.style.scrollSnapType = "";
    };
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(settle, REST);
  }, [count, look, hold]);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const moveTo = useCallback(
    (i: number, slide: boolean) => {
      const el = ref.current;
      if (!el) return;
      at.current = i;
      sent.current = true;
      sentAt.current = performance.now();
      // New places to land stop a slide that has only just begun. One that doesn't
      // snap can't be stopped so, and it gets them when it has come to rest.
      if (!slide) hold(i);
      else if (OVERSHOOTS) el.style.scrollSnapType = "none";
      const left = (el.scrollWidth / count) * i * (isRtl(el) ? -1 : 1);
      el.scrollTo({ left, behavior: slide && !prefersReducedMotion() ? "smooth" : "instant" });
      rest();
    },
    [count, rest, hold],
  );

  // On the right picture before the first paint, and still on it after the
  // window changes size.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    moveTo(at.current, false);
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      moveTo(at.current, false);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [moveTo]);

  // Sent from outside: an arrow, a dot, a design picked from the grid. The one
  // beside it slides in; further away it is simply there, rather than racing
  // past pictures that haven't loaded.
  useLayoutEffect(() => {
    if (index !== at.current) moveTo(index, Math.abs(index - at.current) === 1);
  }, [index, moveTo]);

  useMouseDrag(ref, {
    start() {
      pulledFrom.current = at.current;
      sent.current = false;
      // Snapping would hold on to the picture instead of letting it follow.
      if (ref.current) ref.current.style.scrollSnapType = "none";
    },
    end(moved, speed) {
      const el = ref.current;
      const from = pulledFrom.current ?? at.current;
      pulledFrom.current = null;
      if (!el) return;
      const width = el.clientWidth;
      const turned = Math.abs(speed) > FLICK ? speed > 0 === moved > 0 : Math.abs(moved) > width * TURN;
      const steps = turned ? Math.max(1, Math.round(Math.abs(moved) / width)) : 0;
      // A push to the right brings in what lies on the left.
      const way = moved > 0 === isRtl(el) ? 1 : -1;
      const to = Math.min(count - 1, Math.max(0, from + way * steps));
      moveTo(to, true);
      tell.current(to);
    },
  });

  const share = `${100 / count}%`;
  return (
    <div
      ref={ref}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      onScroll={() => {
        look();
        rest();
      }}
      onLoadCapture={() => savesData() || setReady(true)}
      onPointerDown={() => {
        setReady(true);
        sent.current = false;
        // Caught while still gliding: the next swipe counts from here.
        hold(at.current);
        if (ref.current) ref.current.style.scrollSnapType = "";
      }}
      onTouchStart={() => {
        touched.current = true;
      }}
      onTouchEnd={(e) => {
        touched.current = e.touches.length > 0;
        rest();
      }}
      onTouchCancel={(e) => {
        touched.current = e.touches.length > 0;
        rest();
      }}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        const to = index + ((e.key === "ArrowLeft") === isRtl(e.currentTarget) ? 1 : -1);
        if (to >= 0 && to < count) onIndex(to);
      }}
      className="no-scrollbar absolute inset-0 snap-x snap-mandatory select-none overflow-x-auto overflow-y-hidden overscroll-x-contain"
    >
      <div className="flex h-full" style={{ width: `${count * 100}%` }}>
        {over && (
          <div
            className="pointer-events-none sticky start-0 z-20 h-full shrink-0"
            style={{ width: share, marginInlineEnd: `-${share}` }}
          >
            {over}
          </div>
        )}
        {images.map((src, i) => (
          <div key={`${src}-${i}`} className="relative h-full shrink-0 snap-start snap-always" style={{ width: share }}>
            {seen.has(i) && children(src, i, i === index)}
          </div>
        ))}
      </div>
    </div>
  );
}
