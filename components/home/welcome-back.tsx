"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { afterIntro } from "@/components/season/particles";
import { newestProduct } from "@/lib/bell";
import { isSoldOut } from "@/lib/products";
import { TOUR_DONE_KEY } from "@/lib/tour/steps";
import { whenIdle } from "@/lib/when-idle";

const WelcomeBackModal = dynamic(
  () => import("@/components/home/welcome-back-modal").then((m) => m.WelcomeBackModal),
  { ssr: false },
);

const KEY = "rofoof.visit";
/** Away long enough to have missed something. */
const AWAY_MS = 2 * 24 * 60 * 60 * 1000;

/** When they were last here, by this device's clock, and the newest product
 *  there was at the time, by the server's. */
interface Visit {
  at: number;
  newest: string;
}

function lastVisit(): Visit | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Visit | null;
    return v && typeof v.at === "number" && typeof v.newest === "string" ? v : null;
  } catch {
    return null;
  }
}
function saveVisit(visit: Visit) {
  try {
    localStorage.setItem(KEY, JSON.stringify(visit));
  } catch {
    /* storage blocked: they are simply never "back" */
  }
}

/** Where they are shopping: not signing in, paying, or running the place. */
const isShopping = (path: string) =>
  path === "/" || /^\/(store|special|section|favorites)(\/|$)/.test(path);

/**
 * Greets someone who has been away a while with what they missed, once per
 * return. It waits for the page to be idle and for the welcome flurry to land,
 * and gives way to anything else that is open or about to be: the tour, the
 * basket, a product. Whoever it misses finds the same news in the bell.
 */
export function WelcomeBack() {
  const { products } = useCatalog();
  const [missed, setMissed] = useState<string[] | null>(null);
  const pathname = usePathname();
  // Read when the moment comes, not when it was asked for.
  const latest = useRef({ products, pathname });
  useEffect(() => {
    latest.current = { products, pathname };
  }, [products, pathname]);

  useEffect(() => {
    let cancelWait = () => {};
    const cancelIdle = whenIdle(() => {
      const last = lastVisit();
      const newest = newestProduct(latest.current.products);
      const now = Date.now();
      saveVisit({ at: now, newest });
      if (!last || now - last.at < AWAY_MS) return;
      try {
        // Never shown the tour: it is about to start, or will be.
        if (localStorage.getItem(TOUR_DONE_KEY) === null) return;
      } catch {
        return;
      }
      const ids = latest.current.products
        .filter((p) => Date.parse(p.createdAt) > Date.parse(last.newest) && !isSoldOut(p))
        .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
        .map((p) => p.id);
      if (ids.length === 0) return;
      cancelWait = afterIntro(() => {
        // Every window on the site stops the page scrolling behind it.
        const busy = document.body.style.overflow === "hidden";
        if (!busy && isShopping(latest.current.pathname)) setMissed(ids);
      });
    }, 3000);

    // Away is counted from when they left, not from when they came.
    const onHide = () => {
      const last = document.hidden ? lastVisit() : null;
      if (last) saveVisit({ ...last, at: Date.now() });
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      cancelIdle();
      cancelWait();
      document.removeEventListener("visibilitychange", onHide);
    };
  }, []);

  const close = useCallback(() => setMissed(null), []);
  return missed && <WelcomeBackModal productIds={missed} onClose={close} />;
}
