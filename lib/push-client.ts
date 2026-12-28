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

interface State {
  view: PushView;
  /** the shop's own window about it is open */
  open: boolean;
}
const START: State = { view: "unsupported", open: false };
let state = START;
const listeners = new Set<() => void>();
function set(patch: Partial<State>) {
  const next = { ...state, ...patch };
  if (next.view === state.view && next.open === state.open) return;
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
export const closePushWindow = () => set({ open: false });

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

const JSON_POST = { method: "POST", headers: { "Content-Type": "application/json" } };

/** Sign this phone up, or tell the server what has changed about it. */
async function connect({ userId, lang }: Who, hello: boolean) {
  const worker = await within(navigator.serviceWorker.ready, 15_000);
  let sub = await worker.pushManager.getSubscription();
  const installed = isStandalone();
  const orders = deviceOrders().map(({ code, phone }) => ({ code, phone }));
  const about = (endpoint?: string) => JSON.stringify([endpoint, userId, lang, installed, orders.map((o) => o.code)]);

  const memo = read();
  if (!hello && sub && memo.told === about(sub.endpoint) && Date.now() - (memo.at ?? 0) < DAY) return;

  const wanted = await shopKey();
  if (!wanted) throw new Error("not ready");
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
    30_000,
  );
  const res = await fetch("/api/push", {
    ...JSON_POST,
    body: JSON.stringify({ ...sub.toJSON(), lang, installed, orders, old, hello: hello || undefined }),
  });
  if (!res.ok) {
    // Its push service wouldn't take the first one: an address of no use.
    if (res.status === 502) await sub.unsubscribe().catch(() => false);
    throw new Error(`push ${res.status}`);
  }
  write({ told: about(sub.endpoint), at: Date.now(), key: wanted, off: undefined, rest: undefined });
}

let busy: Promise<void> | null = null;
/** A phone with no push service fails every time: once per visit is enough. */
let failed = false;
/**
 * See where this phone stands. Where notifications are already allowed, keep the
 * server's record of it right, with nothing asked and nothing shown.
 */
export async function syncPush(who: Who): Promise<void> {
  const view = look();
  const allowed = (view === "ask" || view === "on") && Notification.permission === "granted" && !read().off;
  if (allowed && !failed) {
    await busy;
    busy = connect(who, false).catch(() => {
      failed = navigator.onLine;
    });
    await busy;
  }
  set({ view: look() });
}

/** Turn them on. Call it straight from a tap: a browser asks for nothing less. */
export async function enablePush(who: Who): Promise<"on" | "blocked" | "later" | "failed"> {
  const answer = await Notification.requestPermission();
  if (answer !== "granted") {
    set({ view: look() });
    return answer === "denied" ? "blocked" : "later";
  }
  await busy;
  try {
    await connect(who, true);
  } catch {
    // A dropped connection puts itself right, silently, on the next visit. What
    // is left is phones with no push service: those aren't asked every day.
    write({ rest: Date.now() + 7 * DAY });
    set({ view: look() });
    return "failed";
  }
  set({ view: look() });
  return "on";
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
