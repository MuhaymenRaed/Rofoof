"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { BellRow } from "@/components/layout/bell-row";
import { PushRow } from "@/components/layout/push-row";
import { Bell, X } from "@/components/icons";
import { bellItems, caughtUp, firstLook, readSeen, writeSeen, type BellFeed, type BellSeen } from "@/lib/bell";
import { chime, readyChime } from "@/lib/chime";
import { deviceOrders } from "@/lib/device-orders";
import { clearShown } from "@/lib/push-client";
import { whenIdle } from "@/lib/when-idle";

/** How old the news may be before it is asked for again. */
const STALE_WHEN_OPENED = 30_000;
const STALE_ON_RETURN = 5 * 60_000;
/** localStorage: the news that has already made a sound here. */
const RUNG_KEY = "rofoof.bell.rung";

/**
 * The bell in the header, and the small panel under it: where an order has got
 * to, what the shop has to say, and the products added since the last look.
 *
 * It asks once the page is idle, again when someone comes back to the tab after
 * a while, when a notification reaches the phone, and when the panel is opened —
 * never on a timer, which on mobile data would be paying to hear "nothing new".
 */
export function NotificationBell() {
  const { t, products } = useCatalog();
  const { user, ready, isAdmin } = useAuth();
  const userId = user?.id ?? null;
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState<{ userId: string | null; feed: BellFeed } | null>(null);
  const [failed, setFailed] = useState(false);
  const [seen, setSeen] = useState<BellSeen | null>(null);
  const askedAt = useRef(0);

  // One account's messages never show under another's, not even for a moment.
  const feed = loaded && loaded.userId === userId ? loaded.feed : null;

  const load = useCallback(async () => {
    askedAt.current = Date.now();
    try {
      const res = await fetch("/api/bell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orders: deviceOrders().map(({ code, phone }) => ({ code, phone })) }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const next = (await res.json()) as BellFeed;
      const marks = readSeen() ?? firstLook(next, products);
      writeSeen(marks);
      setSeen(marks);
      setLoaded({ userId, feed: next });
      setFailed(false);
    } catch {
      askedAt.current = 0;
      setFailed(true);
    }
  }, [userId, products]);

  // On arrival, after signing in or out, and when the shop's data was refreshed
  // — which is what follows placing an order.
  useEffect(() => {
    if (!ready) return;
    return whenIdle(() => void load(), 4000);
  }, [ready, load]);

  // From public/sw.js: a notification arrived while the shop is on screen, or
  // one was tapped. It waits for the answer on the port that comes with it.
  useEffect(() => {
    // Instagram's browser on an iPhone has none. Asked with `in`, because the
    // build takes `if (!navigator.serviceWorker)` for never true and drops it.
    if (!("serviceWorker" in navigator)) return;
    const worker = navigator.serviceWorker;
    const onMessage = (e: MessageEvent<{ type?: string; path?: string }>) => {
      const { type, path } = e.data ?? {};
      if (type === "rofoof:push") {
        e.ports[0]?.postMessage({ rang: chime() });
        void load();
      } else if (type === "rofoof:go" && path) {
        e.ports[0]?.postMessage({ ok: true });
        router.push(path);
      }
    };
    worker.addEventListener("message", onMessage);
    return () => worker.removeEventListener("message", onMessage);
  }, [load, router]);

  useEffect(() => readyChime(), []);

  // Back on this tab after a while, or back on the network.
  useEffect(() => {
    const again = () => {
      if (!document.hidden && Date.now() - askedAt.current > STALE_ON_RETURN) void load();
    };
    document.addEventListener("visibilitychange", again);
    window.addEventListener("online", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      window.removeEventListener("online", again);
    };
  }, [load]);

  const items = useMemo(() => {
    if (!feed || !seen) return [];
    // An admin moves the orders on; the shop needn't tell them what they did.
    return bellItems(isAdmin ? { ...feed, orders: [] } : feed, products, seen);
  }, [feed, products, seen, isAdmin]);
  const unread = items.filter((i) => i.unread).length;

  // Each piece of news rings once: not again on the next page, or the next visit.
  useEffect(() => {
    if (open) return;
    const fresh = items.filter((i) => i.unread).map((i) => `${i.key}@${i.at}`);
    if (fresh.length === 0) return;
    try {
      const rung = new Set<string>(JSON.parse(localStorage.getItem(RUNG_KEY) ?? "[]"));
      if (fresh.every((k) => rung.has(k)) || !chime()) return;
      localStorage.setItem(RUNG_KEY, JSON.stringify(fresh));
    } catch {
      /* storage blocked: the badge still says it */
    }
  }, [items, open]);

  /** Closing is what marks things read, so what is new stays marked while it is
   *  being looked at. */
  const close = useCallback(() => {
    setOpen(false);
    if (!feed || !seen) return;
    void clearShown();
    const marks = caughtUp(feed, products, seen);
    writeSeen(marks);
    setSeen(marks);
  }, [feed, products, seen]);

  function toggle() {
    if (open) {
      close();
      return;
    }
    setOpen(true);
    if (Date.now() - askedAt.current > STALE_WHEN_OPENED) void load();
  }

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, close]);

  const badge = !open && unread > 0;

  return (
    // On a phone the panel hangs from the header and spans it; from `md` up it
    // hangs from the bell itself.
    <div ref={wrap} className="md:relative">
      <button
        ref={button}
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread > 0 ? t("notif.titleNew").replace("{n}", String(unread)) : t("notif.title")}
        className={`tap relative grid h-9 w-9 place-items-center rounded-lg transition hover:bg-surface-2 hover:text-ink ${
          open ? "bg-surface-2 text-brand" : "text-ink-2"
        }`}
      >
        <Bell size={18} className={badge ? "bell-ring" : undefined} />
        {badge && (
          <span
            key={unread}
            className="count-pop absolute end-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-white"
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t("notif.title")}
          className="bell-panel absolute inset-x-3 top-full mt-2 flex flex-col overflow-hidden rounded-3xl border border-line-2 bg-surface shadow-2xl md:inset-x-auto md:end-0 md:w-96"
        >
          <div className="flex shrink-0 items-center justify-between border-b border-line-2 py-2 pe-2 ps-4">
            <h2 className="text-sm font-black text-ink">{t("notif.title")}</h2>
            <button
              type="button"
              onClick={close}
              aria-label={t("aria.close")}
              className="tap grid h-9 w-9 place-items-center rounded-xl text-ink-3 transition hover:bg-surface-2 hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {items.length > 0 ? (
              <ul className="divide-y divide-line-2">
                {items.map((item) => (
                  <li key={item.key}>
                    <BellRow item={item} now={feed!.now} onNavigate={close} />
                  </li>
                ))}
              </ul>
            ) : feed ? (
              <div className="px-6 py-10 text-center">
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-surface-2 text-ink-3">
                  <Bell size={22} />
                </span>
                <p className="mt-3 text-[13px] font-extrabold text-ink">{t("notif.empty")}</p>
                <p className="mx-auto mt-1 max-w-60 text-pretty text-xs leading-relaxed text-ink-3">{t("notif.emptyHint")}</p>
              </div>
            ) : failed ? (
              <div className="px-6 py-10 text-center">
                <p className="text-[13px] font-bold text-ink-2">{t("notif.failed")}</p>
                <button
                  type="button"
                  onClick={() => {
                    setFailed(false);
                    void load();
                  }}
                  className="tap mt-3 rounded-xl border border-line px-4 py-2 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand"
                >
                  {t("notif.retry")}
                </button>
              </div>
            ) : (
              <ul aria-busy="true" className="divide-y divide-line-2">
                {[0, 1].map((i) => (
                  <li key={i} className="flex gap-3 px-4 py-3.5">
                    <span className="skeleton h-11 w-11 shrink-0 rounded-2xl" />
                    <span className="flex-1 space-y-2 pt-1">
                      <span className="skeleton block h-3 w-2/3 rounded-full" />
                      <span className="skeleton block h-2.5 w-full rounded-full" />
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <PushRow onLeave={close} />
          {ready && !user && (
            <Link
              href="/login?next=/orders"
              onClick={close}
              className="tap shrink-0 border-t border-line-2 px-4 py-3 text-center text-[11px] font-bold leading-relaxed text-brand transition hover:bg-brand-soft"
            >
              {t("notif.signIn")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
