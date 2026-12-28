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
let open = NONE;
const listeners = new Set<() => void>();
const setOpen = (next: readonly string[]) => {
  open = next;
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

/**
 * Say which sections this page has open on top of its own look, outermost first:
 * the store with only games picked, games with only Resident Evil picked.
 */
export function useOpenSections(codes: readonly string[]) {
  const key = codes.join("|");
  useEffect(() => {
    if (!key) return;
    setOpen(key.split("|"));
    return () => setOpen(NONE);
  }, [key]);
}

export function usePageStyle(): SectionStyle | undefined {
  const { sectionStyles } = useCatalog();
  const pathname = usePathname();
  const over = useSyncExternalStore(subscribe, () => open, () => NONE);
  return useMemo(() => layeredStyle(sectionStyles, sectionForPath(pathname), over), [sectionStyles, pathname, over]);
}
