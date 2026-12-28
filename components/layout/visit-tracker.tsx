"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { whenIdle } from "@/lib/when-idle";

/**
 * Records that this browser opened a page, for the dashboard's visitor numbers.
 *
 * ONE ROW PER PAGE PER TAB, not per navigation. A shopper who walks the store,
 * opens four products and comes back to the home page should read as one visit
 * with a handful of pages, not as a dozen. The guard is a module-level Set,
 * which lives exactly as long as the tab does.
 *
 * Every browser counts, from its first page. Each gets a random number of its
 * own, kept in its own storage and sent nowhere but `page_views`. It is NOT the
 * coupon marker (lib/device-id.ts): that one is stored beside orders, and only
 * someone who has ordered or tried a coupon has it. Borrowing it left out
 * everybody who came just to look, until COUNTING_SINCE (lib/visitors.ts).
 *
 * The first page of a tab also says which app or site it was opened from and
 * what kind of phone it is, so the shop knows where its shoppers find it.
 *
 * Why this is cheap enough for the connections this shop runs on: one small
 * insert once the page is idle, never awaited and never retried, and a failure
 * is swallowed. Analytics must not cost a shopper a round trip they can feel,
 * and must never be the reason a page appears broken.
 *
 * Renders nothing.
 */

const VISITOR_KEY = "rofoof.visitor";
/** `page_views.visitor_id` is a uuid column; anything else would be refused. */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/**
 * Programs, not shoppers: search engines that run the page like a browser, each
 * time with empty storage. "bot/" keeps its slash because Cubot makes phones.
 */
const ROBOT_RE = /bot\/|adsbot|crawler|spider|slurp|headless|lighthouse/i;

/**
 * The places worth a name (SOURCE_KEY in lib/visitors.ts), told by the link's
 * own tag, the page that linked here, or the app whose browser this is: most
 * apps open links inside themselves and say so. Telegram before Facebook,
 * because Android calls it org.telegram.messenger.
 */
const PLACES: [RegExp, string][] = [
  [/instagram/, "instagram"],
  [/telegram|\bt\.me\b/, "telegram"],
  [/facebook|\bfb\.|fban|fbav|fb_iab|messenger/, "facebook"],
  [/tiktok|musical_ly|bytedance/, "tiktok"],
  [/whatsapp|\bwa\.me\b/, "whatsapp"],
  [/snapchat/, "snapchat"],
  [/youtube|youtu\.be/, "youtube"],
  [/\bgoogle\b/, "google"],
];
/** Coming back from signing in, or from another page of ours, isn't arriving. */
const NOT_ARRIVING_RE = /(^|\.)rofoof\.net$|(^|\.)supabase\.co$|^accounts\./;

/** Where this tab was opened from, or null when it was here already. */
function arrivedFrom(): string | null {
  let host = "";
  try {
    host = new URL(document.referrer).hostname;
  } catch {
    // No referrer: typed in, a saved icon, or an app that doesn't say.
  }
  if (host === location.hostname || NOT_ARRIVING_RE.test(host)) return null;
  const tag = new URLSearchParams(location.search).get("utm_source") ?? "";
  const clues = `${tag} ${host} ${navigator.userAgent}`.toLowerCase();
  const place = PLACES.find(([clue]) => clue.test(clues))?.[1];
  if (place) return place;
  if (matchMedia("(display-mode: standalone)").matches) return "app";
  // The column takes a short plain word and nothing else.
  const other = (tag || host.replace(/^www\./, "")).toLowerCase().replace(/[^a-z0-9.-]+/g, "-").slice(0, 60);
  return other || "direct";
}

function device(): string {
  const ua = navigator.userAgent;
  if (/android/i.test(ua)) return "android";
  // An iPad calls itself a Mac, but no Mac has a touch screen.
  if (/iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "iphone";
  return "computer";
}

/** Paths already recorded in this tab. */
const seen = new Set<string>();
/** Kept here too, so a browser that blocks storage is one visitor per tab. */
let visitor = "";

/** Older phones have no crypto.randomUUID. */
function newId(): string {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = Array.from(b, (n) => n.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}

function visitorId(): string {
  if (visitor) return visitor;
  try {
    const saved = localStorage.getItem(VISITOR_KEY);
    if (saved && UUID_RE.test(saved)) return (visitor = saved);
  } catch {
    // Storage blocked: the number below lasts as long as the tab.
  }
  visitor = newId();
  try {
    localStorage.setItem(VISITOR_KEY, visitor);
  } catch {
    // As above.
  }
  return visitor;
}

export function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    // The dashboard is the shop looking at itself; counting it would inflate
    // every figure on the very screen that reports them.
    if (pathname.startsWith("/dashboard") || seen.has(pathname)) return;

    return whenIdle(() => {
      if (seen.has(pathname) || navigator.webdriver || ROBOT_RE.test(navigator.userAgent)) return;
      // Marked before the request, not after: two rows for one page would
      // quietly double the numbers.
      seen.add(pathname);
      const views = createSupabaseBrowserClient().from("page_views");
      const visit = { page_path: pathname.slice(0, 200), visitor_id: visitorId() };
      void views
        .insert({ ...visit, ...(seen.size === 1 && { source: arrivedFrom(), device: device() }) })
        .then(({ error }) => {
          // Those two columns arrive with docs/00-RUN-THIS.sql. Without them the
          // whole row was refused, and the visit still counts.
          if (error?.code === "PGRST204") void views.insert(visit).then(() => {});
        });
    });
  }, [pathname]);

  return null;
}
