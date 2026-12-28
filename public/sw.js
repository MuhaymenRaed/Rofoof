/*
 * Service worker — installability, notifications on the phone (at the end),
 * and a cache for storage images.
 *
 * It still caches NOTHING of the storefront itself. The shop is server-rendered
 * with ISR/revalidation, and a cached page or API response would mean serving
 * customers stale prices and stock — so HTML, RSC payloads, auth and every
 * Supabase REST call pass straight through to the network, exactly as before.
 *
 * The one exception is uploaded images, and only because they are the thing
 * that can't go stale: every object path carries a UUID or a timestamp, so a
 * given URL returns the same bytes forever. Editing a product writes a NEW path
 * and the old entry is simply never asked for again.
 *
 * Why it's worth the exception: with Vercel's image optimizer switched off
 * (see next.config.ts), photos come straight from Supabase Storage, and each
 * one is billed as egress every time a browser actually fetches it. A one-year
 * `Cache-Control` covers a shopper whose HTTP cache survives — but on the
 * cheap Android phones this shop runs on, that cache is small and gets evicted
 * constantly, so returning customers were re-downloading the whole catalogue
 * over and over. Cache Storage is not evicted under the same pressure, which
 * turns a repeat visit into zero bytes instead of a fresh bill.
 *
 * It doubles as offline support: a photo already seen still renders with no
 * connection at all.
 */

// Bumped to v2 with the move to R2: the old cache is keyed by Supabase URLs
// that nothing requests any more, so the activate handler below deletes it
// rather than leaving a few hundred dead entries on every phone.
const IMAGE_CACHE = "rofoof-storage-images-v2";

/**
 * Which requests are cacheable media.
 *
 * Media lives on Cloudflare R2 now, served from its own hostname, so matching
 * is by HOST rather than by the `/storage/v1/object/public/` path this used to
 * look for. That path check silently stopped matching anything the moment the
 * URLs changed — the cache would have quietly done nothing, which on this
 * shop's connections is the difference between a repeat visit costing zero
 * bytes and costing a full catalogue of thumbnails.
 *
 * Supabase is still matched: rows written before the migration keep their old
 * URLs until the database rewrite lands, and nothing says both cannot be in
 * flight at once.
 */
const MEDIA_HOSTS = ["media.rofoof.net"];
const SUPABASE_STORAGE_PATH = "/storage/v1/object/public/";

function isMedia(url) {
  return MEDIA_HOSTS.includes(url.hostname) || url.pathname.includes(SUPABASE_STORAGE_PATH);
}

/**
 * Roughly a full catalogue of thumbnails plus the photos of anything actually
 * opened. Entries are small (the thumb variant is a few KB), and the trim below
 * keeps the total bounded so this can't grow without limit on a phone.
 */
const MAX_ENTRIES = 400;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      // Drop caches from an older version of this file.
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("rofoof-storage-images-") && n !== IMAGE_CACHE)
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  ),
);

/**
 * Oldest-first trim. `cache.keys()` returns insertion order, so slicing the
 * front is a usable approximation of LRU without tracking access times.
 */
async function trim(cache) {
  const keys = await cache.keys();
  if (keys.length <= MAX_ENTRIES) return;
  await Promise.all(keys.slice(0, keys.length - MAX_ENTRIES).map((k) => cache.delete(k)));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  // Everything that isn't a media object keeps its old behaviour: untouched,
  // straight to the network.
  if (!isMedia(url)) return;
  // Section music lives on the same host, but a player reads it in ranges, and
  // a partial (206) response can't be cached: put() throws, and the music with
  // it. Straight to the network, where the browser's own cache handles it.
  if (request.destination === "audio" || request.headers.has("range") || url.pathname.endsWith(".mp3")) return;

  // Key without the query string. The retry hook appends `?retry=N` to defeat
  // negative caching, and keying on the full URL would make every one of those
  // a guaranteed miss — re-downloading a photo we already hold.
  const key = url.origin + url.pathname;

  event.respondWith(
    (async () => {
      const cache = await caches.open(IMAGE_CACHE);
      const hit = await cache.match(key);
      if (hit) return hit;

      const response = await fetch(request);
      // Only store a real, complete success. A 404, a 402 or an opaque
      // cross-origin error cached here would be sticky in a way the retry
      // ladder could never recover from.
      if (response.ok && response.type !== "opaque") {
        await cache.put(key, response.clone());
        // Deliberately not awaited: trimming must not delay the picture.
        trim(cache);
      }
      return response;
    })(),
  );
});

/* -------------------------------- notifications ------------------------------- *
 * Sent by lib/push/send.ts to phones that asked for them (lib/push-client.ts).
 */

const windows = () => self.clients.matchAll({ type: "window", includeUncontrolled: true });

/** Say something to an open page and wait briefly for its answer: null if none
 *  comes, from a page still loading or one the phone has frozen. */
function ask(page, message, ms) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const timer = setTimeout(() => resolve(null), ms);
    port1.onmessage = (e) => {
      clearTimeout(timer);
      resolve(e.data);
    };
    page.postMessage(message, [port2]);
  });
}

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // Shown all the same: a browser takes the permission back from a site that
    // is sent something and shows nothing.
  }
  event.waitUntil(show(message));
});

async function show({ title, body, url, tag, lang }) {
  // A page on screen updates its bell and plays the shop's own two notes; the
  // phone needn't sound as well.
  const visible = (await windows()).filter((w) => w.visibilityState === "visible");
  const answers = await Promise.all(visible.map((w) => ask(w, { type: "rofoof:push" }, 700)));
  await self.registration.showNotification(title || "رفوف", {
    body: body || "",
    icon: "/icon-192.png",
    badge: "/badge-96.png",
    lang: lang || "ar",
    dir: lang === "en" ? "ltr" : "rtl",
    data: { url: url || "/" },
    // The same order moving on again takes the place of the last word on it.
    ...(tag ? { tag, renotify: true } : {}),
    ...(answers.some((a) => a && a.rang) ? { silent: true } : {}),
  });
  try {
    const shown = await self.registration.getNotifications();
    await self.navigator.setAppBadge?.(shown.length);
  } catch {
    /* the number on the app's icon is a nicety */
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openAt(event.notification.data?.url || "/"));
});

async function openAt(path) {
  const target = new URL(path, self.location.origin);
  const href = target.origin === self.location.origin ? target.href : self.location.origin + "/";
  const pages = await windows();
  const page = pages.find((w) => w.visibilityState === "visible") ?? pages[0];
  if (page) {
    try {
      const front = await page.focus();
      // It goes there by itself, so the basket and the music carry on. A page
      // that doesn't answer is loaded afresh.
      const { pathname, search } = new URL(href);
      if (!(await ask(front, { type: "rofoof:go", path: pathname + search }, 1500))) await front.navigate(href);
      return;
    } catch {
      /* it can't be steered from here: open the shop anew */
    }
  }
  await self.clients.openWindow(href);
}

// The browser gave this phone a new address on its own: pass it on.
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const old = event.oldSubscription;
      const key = old?.options?.applicationServerKey;
      const now =
        event.newSubscription ??
        (key && (await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key })));
      if (!now) return;
      await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...now.toJSON(), old: old?.endpoint }),
      });
    })(),
  );
});
