"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { useTour } from "@/components/tour/tour-provider";
import { afterIntro } from "@/components/season/particles";
import { DEVICE_ORDERS_EVENT, deviceOrders } from "@/lib/device-orders";
import { noteAsked, openPushWindow, pushStore, shopKey, shouldAsk, syncPush, type Who } from "@/lib/push-client";
import { TOUR_DONE_KEY } from "@/lib/tour/steps";
import { whenIdle } from "@/lib/when-idle";

const PushWindow = dynamic(() => import("./push-window").then((m) => m.PushWindow), { ssr: false });

export const usePush = () => useSyncExternalStore(pushStore.subscribe, pushStore.get, pushStore.getServer);

/** Who the notifications of this phone are for. */
export function useWho(): Who {
  const { user } = useAuth();
  const { lang } = useCatalog();
  const userId = user?.id ?? null;
  return useMemo(() => ({ userId, lang }), [userId, lang]);
}

/** What a hand on the page sets off, and how long it has to have been away. */
const HAND = ["pointerdown", "touchmove", "wheel", "keydown"] as const;
const PAUSE_MS = 1500;

/** Not the moment: something else is open, being typed, or being paid for. */
function inTheWay(): boolean {
  const at = document.activeElement;
  const covered = (x: number) => !!document.elementFromPoint(x, window.innerHeight / 2)?.closest(".fixed");
  return (
    document.hidden ||
    // Most windows stop the page scrolling behind them. The lists and panels
    // that don't lie over its edge or its middle, or hang from the header.
    document.body.style.overflow === "hidden" ||
    covered(4) ||
    covered(window.innerWidth / 2) ||
    document.querySelector('header [aria-expanded="true"]') !== null ||
    (at instanceof HTMLElement && at.matches("input, textarea, select")) ||
    /^\/(dashboard|login|forgot-password|auth)(\/|$)/.test(window.location.pathname)
  );
}

/** Never shown the tour: it is about to start, or will be. */
function beforeTour(): boolean {
  try {
    return localStorage.getItem(TOUR_DONE_KEY) === null;
  } catch {
    return false;
  }
}

/**
 * Keeps this phone's notifications right, and asks for them where they are still
 * off (see shouldAsk). It waits for the page, the welcome flurry, the tour and
 * whatever is open, and asks once each has had its turn and the hand has paused:
 * a window that slides in under a finger is pressed by accident.
 */
export function PushPrompt() {
  const { user, ready } = useAuth();
  const { active: touring } = useTour();
  const { view, open } = usePush();
  const who = useWho();

  // Who is signed in, the language, or the orders placed here have changed; or
  // they are back from the phone's settings.
  useEffect(() => {
    if (!ready) return;
    const sync = () => void syncPush(who);
    const onReturn = () => {
      if (!document.hidden) sync();
    };
    const cancel = whenIdle(sync, 5000);
    window.addEventListener(DEVICE_ORDERS_EVENT, sync);
    document.addEventListener("visibilitychange", onReturn);
    // Allowed without a tap here: beside the address, or a moment after the
    // question was answered. Nothing more to press.
    const watch = new AbortController();
    navigator.permissions
      ?.query({ name: "notifications" })
      .then((status) => status.addEventListener("change", sync, { signal: watch.signal }))
      .catch(() => {
        /* a browser that can't say: the next visit finds out */
      });
    return () => {
      watch.abort();
      cancel();
      window.removeEventListener(DEVICE_ORDERS_EVENT, sync);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [ready, who]);

  useEffect(() => {
    if (!ready || touring || open) return;
    let timer = 0;
    let busy = false;
    let over = false;
    let touchedAt = 0;
    const touch = () => {
      touchedAt = Date.now();
    };
    const notNow = () => Date.now() - touchedAt < PAUSE_MS || inTheWay();
    const stop = () => {
      over = true;
      window.clearInterval(timer);
      for (const e of HAND) window.removeEventListener(e, touch, true);
    };
    for (const e of HAND) window.addEventListener(e, touch, { capture: true, passive: true });
    const cancelWait = afterIntro(() => {
      timer = window.setInterval(async () => {
        if (busy || notNow() || beforeTour() || !shouldAsk(view, !!user || deviceOrders().length > 0)) return;
        busy = true;
        const key = await shopKey();
        busy = false;
        if (over) return;
        // The shop's side may not be set up yet: then there is nothing to ask for.
        if (!key) return stop();
        // They opened something while it loaded: the next round asks.
        if (notNow()) return;
        stop();
        noteAsked(view);
        openPushWindow();
      }, 2500);
    });
    return () => {
      cancelWait();
      stop();
    };
  }, [ready, touring, open, view, user]);

  return open && <PushWindow />;
}
