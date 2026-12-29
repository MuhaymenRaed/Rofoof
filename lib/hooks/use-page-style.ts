"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { layeredStyle, sectionForPath, type SectionStyle } from "@/lib/sections";

/**
 * How the page on screen looks and sounds, for the parts of it that live outside
 * the page: the falling shapes and the music are in the root layout, and only
 * the page itself knows which of its sections is open.
 */

const NONE: readonly string[] = [];
/** The sections open on top of the page's own look, outermost first. */
let open = NONE;
/** Whether a press on this page opened them, rather than its address. */
let byHand = false;
/** Sections on offer in front of the visitor, who may well open one next. */
let offered = NONE;

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/** One array for each set of codes, so that saying the same again changes nothing. */
const lists = new Map<string, readonly string[]>([["", NONE]]);
function listOf(codes: readonly string[]): readonly string[] {
  const key = codes.join("|");
  const known = lists.get(key);
  if (known) return known;
  lists.set(key, codes);
  return codes;
}

function setOpen(codes: readonly string[]) {
  const list = listOf(codes);
  if (list === open) return;
  open = list;
  notify();
}

/**
 * A filter was pressed, and these are open now. Said from the press itself: the
 * music answers it there and then, while a weak phone is still drawing the
 * products again. The page says the same a moment later, by useOpenSections().
 */
export function openAtOnce(codes: readonly string[]) {
  byHand = true;
  setOpen(codes);
}

/** Whether what is open was opened by a press on this page. */
export const openedByHand = () => byHand;

/**
 * Say which sections this page has open on top of its own look, outermost first:
 * the store with only games picked, games with only Resident Evil picked.
 * `query` is the address the page was drawn for.
 */
export function useOpenSections(codes: readonly string[], query: string) {
  const key = codes.join("|");
  useEffect(() => {
    const say = () => {
      const list = listOf(key ? key.split("|") : NONE);
      // A link, or the back button: nobody pressed for it here.
      if (list !== open) byHand = false;
      setOpen(list);
    };
    if (new URLSearchParams(window.location.search).toString() === query) return say();
    // Drawn for the press before the last one, which has already said what is
    // open. Its own drawing follows; this is only in case it doesn't.
    const id = window.setTimeout(say, 1500);
    return () => window.clearTimeout(id);
  }, [key, query]);
  useEffect(
    () => () => {
      byHand = false;
      offered = NONE;
      setOpen(NONE);
    },
    [],
  );
}

export function usePageStyle(): SectionStyle | undefined {
  const { sectionStyles } = useCatalog();
  const pathname = usePathname();
  const over = useSyncExternalStore(subscribe, () => open, () => NONE);
  return useMemo(() => layeredStyle(sectionStyles, sectionForPath(pathname), over), [sectionStyles, pathname, over]);
}

/** These sections are in front of the visitor: the parts in an opened list, say. */
export function offerSections(codes: readonly string[]) {
  const list = listOf(codes);
  if (list === offered) return;
  offered = list;
  notify();
}

export const useOfferedSections = () => useSyncExternalStore(subscribe, () => offered, () => NONE);
