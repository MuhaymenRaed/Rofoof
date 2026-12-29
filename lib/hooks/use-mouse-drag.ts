"use client";

import { useEffect, useRef, type RefObject } from "react";

/** A press that moves less than this is still a click. */
const SLACK = 5;
/** A hand that has rested this long (ms) before letting go isn't throwing. */
const PAUSE = 80;

/**
 * Pull a sideways-scrolling row with the mouse, as a finger does.
 *
 * A finger scrolls such a row by itself, and so does a trackpad; an ordinary
 * mouse has nothing but a wheel that goes up and down. `end` is told how far the
 * hand moved and how fast it was going when it let go, in pixels and pixels per
 * millisecond, both positive to the right.
 */
export function useMouseDrag(
  ref: RefObject<HTMLElement | null>,
  on?: { start?: () => void; end?: (moved: number, speed: number) => void },
) {
  const told = useRef(on);
  useEffect(() => {
    told.current = on;
  });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let from = { x: 0, left: 0 };
    let last = { x: 0, at: 0 };
    let speed = 0;
    let dragging = false;

    const move = (e: PointerEvent) => {
      // The button came up somewhere we weren't told about.
      if (e.buttons % 2 === 0) return up(e);
      const moved = e.clientX - from.x;
      if (!dragging) {
        if (Math.abs(moved) < SLACK) return;
        dragging = true;
        // Keeps the hand ours outside the row, and the cursor from flickering
        // over whatever it passes.
        el.setPointerCapture(e.pointerId);
        el.style.cursor = "grabbing";
        told.current?.start?.();
      }
      el.scrollLeft = from.left - moved;
      const took = e.timeStamp - last.at;
      if (took > 0) speed = speed * 0.4 + ((e.clientX - last.x) / took) * 0.6;
      last = { x: e.clientX, at: e.timeStamp };
    };

    const up = (e: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      if (!dragging) return;
      dragging = false;
      el.style.cursor = "";
      // The click that ends a drag isn't meant for what is under it.
      const swallow = (click: MouseEvent) => {
        click.preventDefault();
        click.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
      told.current?.end?.(last.x - from.x, e.timeStamp - last.at > PAUSE ? 0 : speed);
    };

    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || el.scrollWidth <= el.clientWidth + 1) return;
      from = { x: e.clientX, left: el.scrollLeft };
      last = { x: e.clientX, at: e.timeStamp };
      speed = 0;
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    };

    // Or the browser picks the picture itself up, to be dropped somewhere.
    const lift = (e: DragEvent) => e.preventDefault();

    el.addEventListener("pointerdown", down);
    el.addEventListener("dragstart", lift);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("dragstart", lift);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
    };
  }, [ref]);
}
