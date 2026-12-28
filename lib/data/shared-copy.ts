import "server-only";
import { cache } from "react";
import { createAnonClient } from "@/lib/supabase/anon";

/**
 * One copy of a database read, shared by every request.
 *
 * On Cloudflare Workers nothing outlives a request by itself. `unstable_cache`
 * needs OpenNext's incremental cache, which is off on purpose
 * (open-next.config.ts), so every render read the whole catalogue again — and
 * one page view is about seven renders, because Next prefetches the links on
 * it. That came to 2 MB of database traffic per page view, and the shop used
 * 12.8 GB of Supabase's 5 GB in three weeks.
 *
 * So the copy lives in Cloudflare's own Cache API: free, nothing to create in
 * the account, and shared by everyone served from the same data centre. What
 * keeps it true is catalog_version() (docs/00-RUN-THIS.sql), a few bytes that
 * change whenever a row a shopper can see does: an edit in the dashboard, a sale
 * taking stock, a row changed by hand in Supabase. Every render asks it first,
 * so a price or a stock count is never older than the page that shows it.
 *
 * It all fails towards the shop staying open: no cache, read the database; no
 * database, show the last good copy.
 */

const CACHE_NAME = "rofoof-data";
/** Seconds Cloudflare may hold a copy. Long, because it is also what the shop
 *  shows while the database can't be reached. */
const HOLD = 7 * 24 * 60 * 60;
/** Seconds a copy is good for while the database has no catalog_version() yet. */
const UNVERSIONED = 60;
/** Even a copy whose version still matches is read again after this long. */
const VERSIONED = 6 * 60 * 60;
/** A database this slow to say whether anything changed is treated as down. */
const VERSION_WAIT_MS = 4000;

interface Copy {
  /** when its read began */
  at: number;
  /** what catalog_version() said just before that */
  version: string;
  json: string;
}

/**
 * This instance's copies, kept as text: each request parses its own, so nothing
 * one of them does to the data can reach the next. Only text may be shared like
 * this — a promise or a response belongs to the request that made it.
 */
const held = new Map<string, Copy>();

/** Only Cloudflare's runtime has `caches.default`. In Node (`next dev`, the
 *  build) Next's own data cache works, and these reads go straight through. */
const onWorker = () => typeof caches !== "undefined" && "default" in caches;

/** A new build may keep its data in a new shape, so each has its own copies. */
const addressOf = (key: string) => `http://cache.local/${process.env.OPEN_NEXT_BUILD_ID ?? "none"}/${key}`;

/**
 * What the catalogue's version is right now: `missing` before the SQL has been
 * run, `down` when the database didn't answer. Asked once per render.
 */
const catalogVersion = cache(async (): Promise<{ is: string } | "missing" | "down"> => {
  const { data, error } = await createAnonClient()
    .rpc("catalog_version")
    .abortSignal(AbortSignal.timeout(VERSION_WAIT_MS));
  if (!error) return data ? { is: data } : "missing";
  if (error.code === "PGRST202" || error.code === "42883") return "missing";
  console.error("[shared-copy] catalog_version:", error);
  return "down";
});

async function stored(key: string): Promise<Copy | null> {
  try {
    const res = await (await caches.open(CACHE_NAME)).match(addressOf(key));
    if (!res) return null;
    return { at: Number(res.headers.get("x-at")), version: res.headers.get("x-version") ?? "", json: await res.text() };
  } catch (error) {
    console.error("[shared-copy] match:", error);
    return null;
  }
}

/** Where the moment of an admin's last change is kept, like any other copy. */
const CHANGED = "changed";
const lastChange = cache(async () => (await stored(CHANGED))?.at ?? 0);

/**
 * An admin just changed something shoppers see. catalog_version() says so by
 * itself; until its SQL has been run, this is what keeps a product deleted a
 * moment ago from staying on the page for UNVERSIONED seconds more.
 */
export async function markChanged() {
  if (onWorker()) await keep(CHANGED, { at: Date.now(), version: "", json: "1" });
}

async function keep(key: string, copy: Copy) {
  held.set(key, copy);
  try {
    const res = new Response(copy.json, {
      headers: { "cache-control": `max-age=${HOLD}`, "x-at": String(copy.at), "x-version": copy.version },
    });
    await (await caches.open(CACHE_NAME)).put(addressOf(key), res);
  } catch (error) {
    // This instance still has it; the others read it for themselves.
    console.error("[shared-copy] put:", error);
  }
}

/**
 * The shared copy under `key`, or a fresh `read()` that becomes it.
 *
 * Without `seconds` the copy is good for as long as the catalogue's version
 * stays the same. With it, the copy is simply good for that long: for figures
 * that may lag, and that catalog_version() doesn't cover.
 *
 * `read` must throw rather than return something half-read: whatever it returns
 * is what every shopper sees until the next change.
 */
export async function sharedCopy<T>(key: string, read: () => Promise<T>, seconds?: number): Promise<T> {
  if (!onWorker()) return read();

  const version = seconds ? "missing" : await catalogVersion();
  const changed = !seconds && version === "missing" ? await lastChange() : 0;
  const good = (c: Copy) => {
    if (version === "down") return true;
    const age = (Date.now() - c.at) / 1000;
    if (version === "missing") return c.at > changed && age < (seconds ?? UNVERSIONED);
    return c.version === version.is && age < VERSIONED;
  };

  let copy = held.get(key) ?? null;
  if (!copy || !good(copy)) {
    const found = await stored(key);
    if (found && (!copy || found.at > copy.at)) held.set(key, (copy = found));
  }
  if (copy && good(copy)) return JSON.parse(copy.json) as T;

  const at = Date.now();
  try {
    const value = await read();
    await keep(key, { at, version: typeof version === "object" ? version.is : "", json: JSON.stringify(value) });
    return value;
  } catch (error) {
    if (!copy) throw error;
    console.error(`[shared-copy] ${key}: reading failed, showing the last copy:`, error);
    return JSON.parse(copy.json) as T;
  }
}
