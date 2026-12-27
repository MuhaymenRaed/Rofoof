"use client";

import { useCallback, useEffect, useState, type RefObject } from "react";

/**
 * A row that scrolls sideways: whether there is more of it out of sight on each
 * side, and a way to go there. For the arrows of a row a mouse can't swipe.
 * `watch` is whatever changes the row's content without changing its size.
 */
export function useScrollEdges(ref: RefObject<HTMLElement | null>, watch?: unknown) {
  const [more, setMore] = useState({ start: false, end: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      // scrollLeft runs negative in Arabic; the distance from the start edge is
      // what counts in both.
      const from = Math.abs(el.scrollLeft);
      const start = from > 8;
      const end = from + el.clientWidth < el.scrollWidth - 8;
      setMore((m) => (m.start === start && m.end === end ? m : { start, end }));
    };
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [ref, watch]);

  const go = useCallback(
    (to: "start" | "end") => {
      const el = ref.current;
      if (!el) return;
      const rtl = getComputedStyle(el).direction === "rtl";
      const forward = (to === "end") !== rtl;
      el.scrollBy({ left: el.clientWidth * 0.75 * (forward ? 1 : -1), behavior: "smooth" });
    },
    [ref],
  );

  return { more, go };
}
