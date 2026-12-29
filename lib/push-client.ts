import { deviceOrders } from "./device-orders";
import type { Lang } from "./i18n";
import { iosCanNotify, isIosSafari, isStandalone } from "./platform";

/**
 * Notifications on this phone: whether they can be had, turning them on and
 * off, and keeping what the server knows about the phone right (whose account
 * is open on it, its language, the orders placed on it).
 *
 * A browser asks its own question once. After a "no" only the phone's settings
 * can undo it, so the shop always asks first, in its own window.
 */

/**
 * - unsupported: this browser has none (Instagram's own browser, an old iPhone)
 * - install: an iPhone, which gives them only to apps on the home screen
 * - blocked: refused once; only the phone's settings can bring them back
 * - ask: can be turned on here
 * - on: working
 */
export type PushView = "unsupported" | "install" | "blocked" | "ask" | "on";

export interface Who {
  userId: string | null;
  lang: Lang;
}

const KEY = "rofoof.push";
const DAY = 24 * 60 * 60 * 1000;

interface Memo {
  /** what the server was last told about this phone, and when */
  told?: string;
  at?: number;
  /** the key the browser signed up with */
  key?: string;
  /** turned off here by the customer: never brought back by itself */
  off?: boolean;
  /** not to be asked again before this */
  rest?: number;
}

/** The same, for a browser that won't store anything: good until the reload. */
let memory: Memo = {};
function read(): Memo {
  try {
    return (JSON.parse(localStorage.getItem(KEY) ?? "null") as Memo | null) ?? memory;
  } catch {
    return memory;
  }
}
function write(patch: Memo) {
  memory = { ...read(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    /* storage blocked: see `memory` */
  }
}

/* ------------------------------------ state ----------------------------------- */

/**
 * Why the last try to turn them on didn't: it broke off somewhere, or the phone's
 * own question was never answered (closed, or asked twice, once for the browser
 * and once for the shop, as Android does). A refusal is a view of its own.
 */
export type PushTrouble = "failed" | "unanswered";

interface State {
  view: PushView;
  /** the shop's own window about it is open */
  open: boolean;
  trouble: PushTrouble | null;
}
const START: State = { view: "unsupported", open: false, trouble: null };
let state = START;
const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  const next = { ...state, ...patch };
  if (next.view === state.view && next.open === state.open && next.trouble === state.trouble) return;
  state = next;
  listeners.forEach((fn) => fn());
}

export const pushStore = {
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  get: () => state,
  getServer: () => START,
};
export const openPushWindow = () => set({ open: true });
export const closePushWindow = () => set({ open: false, trouble: null });

function look(): PushView {
  if (!("serviceWorker" in navigator && "PushManager" in window && "Notification" in window)) {
    return isIosSafari() && !isStandalone() && iosCanNotify() ? "install" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  const { told, off } = read();
  return Notification.permission === "granted" && told && !off ? "on" : "ask";
}

/* ------------------------------- with the server ------------------------------- */

let key: Promise<string | null> | null = null;
/** The shop's key, or null while its side isn't ready: then nobody is asked. */
export function shopKey(): Promise<string | null> {
  key ??= fetch("/api/push")
    .then(async (res) => (res.ok ? ((await res.json()) as { key: string | null }).key : null))
    .catch(() => null)
    .then((k) => {
      if (!k) key = null;
      return k;
    });
  return key;
}

const toBytes = (s: string) =>
  Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const toText = (b: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

/** A push service that can't be reached may never answer at all. */
const within = <T,>(work: Promise<T>, ms: number) =>
  Promise.race([work, new Promise<never>((_, no) => setTimeout(() => no(new Error("timeout")), ms))]);

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const JSON_POST = { method: "POST", headers: { "Content-Type": "application/json" } };

/**
 * The shop's worker, running. Where there is none yet, because the page asked for
 * it on a connection that dropped, it is asked for again: `ready` alone would
 * wait for one that isn't coming.
 */
async function theWorker(): Promise<ServiceWorkerRegistration> {
  const have = await navigator.serviceWorker.getRegistration();
  if (have?.active) return have;
  await navigator.serviceWorker.register("/sw.js");
  return navigator.serviceWorker.ready;
}

/** Have what can be had before the tap, so the tap is only the question and one request. */
export function preparePush(): void {
  if (look() !== "ask") return;
  void shopKey();
  void theWorker().catch(() => {
    /* the tap tries again */
  });
}

/** How far signing up got: said to the shop when it ends in nothing. */
type Step = "worker" | "key" | "subscribe" | "save";

/** Sign this phone up, or tell the server what has changed about it. */
async function signUp({ userId, lang }: Who, hello: boolean, at: (step: Step) => void) {
  at("worker");
  const worker = await within(theWorker(), 12_000);
  let sub = await worker.pushManager.getSubscription();
  const installed = isStandalone();
  const orders = deviceOrders().map(({ code, phone }) => ({ code, phone }));
  const about = (endpoint?: string) => JSON.stringify([endpoint, userId, lang, installed, orders.map((o) => o.code)]);

  const memo = read();
  if (!hello && sub && memo.told === about(sub.endpoint) && Date.now() - (memo.at ?? 0) < DAY) return;

  at("key");
  const wanted = await shopKey();
  if (!wanted) throw new Error("not ready");
  at("subscribe");
  let old: string | undefined;
  if (sub) {
    const has = sub.options?.applicationServerKey;
    if ((has ? toText(has) : (memo.key ?? wanted)) !== wanted) {
      old = sub.endpoint;
      await sub.unsubscribe();
      sub = null;
    }
  }
  sub ??= await within(
    worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(wanted) }),
    20_000,
  );
  at("save");
  const res = await fetch("/api/push", {
    ...JSON_POST,
    body: JSON.stringify({ ...sub.toJSON(), lang, installed, orders, old, hello: hello || undefined }),
  });
  if (!res.ok) {
    // Its push service won't have this address: the next try gets a new one.
    if (res.status === 502) await sub.unsubscribe().catch(() => false);
    throw new Error(`push ${res.status}`);
  }
  write({ told: about(sub.endpoint), at: Date.now(), key: wanted, off: undefined, rest: undefined });
}

/** Where it stopped, and the browser's own name for why. */
class Stopped extends Error {
  constructor(
    readonly step: Step,
    readonly why: string,
  ) {
    super(`${step}: ${why}`);
  }
}

/** No new try is begun once this long has gone (ms). */
const PATIENCE = 30_000;

/**
 * Sign up, trying again by itself. Any of the steps can fail once and work a
 * second later: a request lost on the way, a push service that answers "aborted"
 * the first time it is asked, a permission the browser has only just written
 * down. Every step finds what the last try left, so going through them again
 * costs nothing. This used to be left to the customer, one press per hiccup.
 */
async function connect(who: Who, hello: boolean) {
  const began = Date.now();
  let step: Step = "worker";
  for (let tries = 1; ; tries++) {
    try {
      return await signUp(who, hello, (s) => {
        step = s;
      });
    } catch (e) {
      if (tries === 3 || Date.now() - began > PATIENCE) throw new Stopped(step, e instanceof Error ? (e.name === "Error" ? e.message : e.name) : "unknown");
      await pause(tries * 700);
    }
  }
}

/** One at a time: two at once would each replace the other's address. */
let line: Promise<unknown> = Promise.resolve();
function inLine(work: () => Promise<void>): Promise<void> {
  const turn = line.then(work);
  line = turn.catch(() => {});
  return turn;
}

/** A tap is turning them on: nothing else needs to. */
let enabling = false;
/** A phone with no push service fails every time: once per visit is enough. */
let failed = false;
/**
 * See where this phone stands. Where notifications are already allowed, keep the
 * server's record of it right, with nothing asked and nothing shown.
 */
export async function syncPush(who: Who): Promise<void> {
  if (enabling) return;
  const view = look();
  const allowed = (view === "ask" || view === "on") && Notification.permission === "granted" && !read().off;
  if (allowed && !failed) {
    await inLine(() => connect(who, false)).catch(() => {
      failed = navigator.onLine;
    });
  }
  // It worked, whatever went wrong before.
  const now = look();
  set({ view: now, ...(now === "on" ? { trouble: null } : {}) });
}

/** The phone's answer. Some give one before the person has: the permission
 *  itself follows a moment later. */
async function permission(): Promise<NotificationPermission> {
  const answer = await Notification.requestPermission();
  if (answer !== "default") return answer;
  for (let i = 0; i < 8 && Notification.permission === "default"; i++) await pause(250);
  return Notification.permission;
}

/**
 * Turn them on; true once they are. Call it straight from a tap: a browser asks
 * for nothing less. Where it doesn't work the store says what stands in the way,
 * and the window shows it.
 */
export async function enablePush(who: Who): Promise<boolean> {
  enabling = true;
  set({ trouble: null });
  let trouble: PushTrouble | null = null;
  try {
    const answer = await permission();
    if (answer === "granted") await inLine(() => connect(who, true));
    else if (answer === "default") trouble = "unanswered";
  } catch (e) {
    trouble = "failed";
    // A dropped connection puts itself right, silently, on the next visit. What
    // is left is phones with no push service: those aren't asked every day.
    write({ rest: Date.now() + 7 * DAY });
    // Only the phone knows where it stopped, and nobody sees its console.
    const { step, why } = e instanceof Stopped ? e : { step: "ask", why: e instanceof Error ? e.name : "unknown" };
    fetch("/api/push", { ...JSON_POST, method: "PATCH", keepalive: true, body: JSON.stringify({ step, why: why.slice(0, 40) }) }).catch(() => {
      /* no connection, which is why, then */
    });
  } finally {
    enabling = false;
  }
  const view = look();
  set({ view, trouble });
  return view === "on";
}

export async function disablePush(): Promise<void> {
  write({ off: true, told: undefined });
  set({ view: look() });
  const worker = await navigator.serviceWorker.getRegistration();
  const sub = await worker?.pushManager.getSubscription();
  if (!sub) return;
  await fetch("/api/push", { ...JSON_POST, method: "DELETE", body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(
    () => {
      /* the address below stops working, and the server drops it when it finds out */
    },
  );
  await sub.unsubscribe();
}

/** Everything was just read in the bell: clear the phone's own list of it too. */
export async function clearShown(): Promise<void> {
  try {
    await (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.();
    const worker = await navigator.serviceWorker?.getRegistration();
    for (const n of (await worker?.getNotifications?.()) ?? []) n.close();
  } catch {
    /* only tidying */
  }
}

/* --------------------------------- when to ask -------------------------------- */

const ASKED_KEY = "rofoof.push.asked"; // sessionStorage: once each time the shop is opened

/**
 * Whether to open the window unasked. The installed app asks each time it is
 * opened until they are on: whoever installed it wants to hear from the shop. In
 * a browser only someone with an account or an order here is asked, once a day.
 */
export function shouldAsk(view: PushView, known: boolean): boolean {
  const installed = isStandalone();
  const willing = view === "ask" ? installed || known : view === "install" ? known : view === "blocked" && installed;
  if (!willing) return false;
  const { off, rest = 0 } = read();
  if (off || Date.now() < rest) return false;
  try {
    return sessionStorage.getItem(ASKED_KEY) === null;
  } catch {
    return false;
  }
}

/** It was opened unasked: how long until the next time. */
export function noteAsked(view: PushView) {
  try {
    sessionStorage.setItem(ASKED_KEY, "1");
  } catch {
    /* then it isn't asked at all: see shouldAsk */
  }
  const days = view === "ask" ? (isStandalone() ? 0 : 1) : 3;
  if (days > 0) write({ rest: Date.now() + days * DAY });
}
