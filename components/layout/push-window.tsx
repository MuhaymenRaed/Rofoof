"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCatalog } from "@/components/providers/store-provider";
import { usePush, useWho } from "@/components/layout/push-prompt";
import { Bell, Check, X } from "@/components/icons";
import type { DictKey } from "@/lib/i18n";
import { isAndroid, isIos, isStandalone } from "@/lib/platform";
import { closePushWindow, enablePush, preparePush } from "@/lib/push-client";

const INSTALL: DictKey[] = ["pwa.iosStep1", "pwa.iosStep2", "pwa.iosStep3", "push.install.step4"];

function unblockSteps(): DictKey[] {
  if (isIos()) return ["push.ios.step1", "push.ios.step2", "push.ios.step3"];
  if (isAndroid() && isStandalone()) return ["push.app.step1", "push.app.step2", "push.app.step3"];
  return ["push.web.step1", "push.web.step2", "push.web.step3"];
}

/** One as it will look on their phone. */
function Sample({ title, body }: { title: DictKey; body: DictKey }) {
  const { t } = useCatalog();
  const text = t(body).replace("{code}", "RF-1024");
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line-2 bg-surface px-3 py-2.5 text-start card-shadow">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft">
        <Image src="/logo.png" alt="" width={26} height={26} className="h-6 w-6 object-contain" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-2">
          <span className="truncate text-[12px] font-extrabold text-ink">{t(title)}</span>
          <span className="shrink-0 text-[10px] font-semibold text-ink-3">{t("notif.now")}</span>
        </span>
        <span className="block truncate text-[11px] font-medium text-ink-2">{text}</span>
      </span>
    </div>
  );
}

function Steps({ steps }: { steps: DictKey[] }) {
  const { t } = useCatalog();
  return (
    <ol className="mt-5 space-y-3 text-start">
      {steps.map((step, i) => (
        <li key={step} className="flex items-start gap-3">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-soft text-[12px] font-black tabular-nums text-brand">
            {i + 1}
          </span>
          <p className="pt-0.5 text-[13px] font-semibold leading-snug text-ink-2">{t(step)}</p>
        </li>
      ))}
    </ol>
  );
}

/**
 * The shop's own question before the browser's. The browser asks only once, so
 * this is where someone sees what they would get, and may say "later" without
 * closing the door for good. Where a tap can't turn them on, it says what can.
 */
export function PushWindow() {
  const { t } = useCatalog();
  const { view, trouble } = usePush();
  const who = useWho();
  const box = useRef<HTMLElement>(null);
  const [working, setWorking] = useState(false);
  const close = useCallback(() => closePushWindow(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    box.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [close]);

  useEffect(() => preparePush(), []);

  // It worked: say so, then get out of the way.
  const done = view === "on";
  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(close, 3200);
    return () => window.clearTimeout(id);
  }, [done, close]);

  async function enable() {
    setWorking(true);
    await enablePush(who);
    setWorking(false);
  }

  const words: Record<"on" | "install" | "blocked" | "ask", { title: DictKey; body: DictKey }> = {
    on: { title: "push.done.title", body: "push.done.body" },
    install: { title: "push.install.title", body: "push.install.body" },
    blocked: { title: "push.blocked.title", body: "push.blocked.body" },
    ask: { title: "push.title", body: "push.body" },
  };
  const shown = view === "unsupported" ? "ask" : view;

  return createPortal(
    <div className="fixed inset-0 z-[70] grid items-end sm:place-items-center sm:p-4">
      <div onClick={close} className="backdrop-in absolute inset-0 bg-black/55" />
      <section
        ref={box}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="push-title"
        className="push-sheet relative z-10 max-h-[92dvh] w-full overflow-y-auto overscroll-contain rounded-t-[2rem] border border-line-2 bg-surface px-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-7 text-center shadow-2xl outline-none sm:max-w-sm sm:rounded-3xl sm:pb-6"
      >
        <button
          type="button"
          onClick={close}
          aria-label={t("aria.close")}
          className="tap absolute end-3 top-3 grid h-10 w-10 place-items-center rounded-xl text-ink-3 transition hover:bg-surface-2 hover:text-ink"
        >
          <X size={18} />
        </button>

        <span
          key={shown}
          className={`mx-auto grid h-16 w-16 animate-pop place-items-center rounded-3xl text-white ${done ? "bg-emerald-600" : "bg-brand"}`}
        >
          {done ? <Check size={30} strokeWidth={2.5} /> : <Bell size={30} className={shown === "ask" ? "bell-ring" : undefined} />}
        </span>
        <h2 id="push-title" className="mt-4 text-balance text-xl font-black leading-snug text-ink">
          {t(words[shown].title)}
        </h2>
        <p role="status" className="mx-auto mt-1.5 max-w-72 text-pretty text-[13px] font-medium leading-relaxed text-ink-2">
          {t(words[shown].body)}
        </p>

        {shown === "ask" && (
          <>
            <div aria-hidden="true" className="stagger mt-5 space-y-2 rounded-3xl bg-surface-2 p-2.5">
              <Sample title="push.shipped.title" body="push.shipped.body" />
              <Sample title="section.fresh" body="notif.newBody" />
            </div>
            {trouble && !working && (
              <p
                role="alert"
                className={`mt-4 rounded-xl px-3 py-2.5 text-xs font-bold leading-relaxed ${
                  trouble === "failed"
                    ? "bg-red-500/10 text-red-600 dark:text-red-400"
                    : "bg-amber-500/12 text-amber-800 dark:text-amber-300"
                }`}
              >
                {t(`push.${trouble}`)}
              </p>
            )}
            <button
              type="button"
              onClick={enable}
              disabled={working}
              className="tap cta mt-5 w-full rounded-2xl bg-brand py-4 text-[15px] font-extrabold text-white transition disabled:opacity-70"
            >
              {t(working ? "push.working" : "push.enable")}
            </button>
            <p className="mt-2.5 text-[11px] font-semibold text-ink-3">{t("push.allow")}</p>
          </>
        )}
        {shown === "install" && <Steps steps={INSTALL} />}
        {shown === "blocked" && <Steps steps={unblockSteps()} />}

        {!done && (
          <button
            type="button"
            onClick={close}
            className={
              shown === "ask"
                ? "tap mt-1 rounded-xl px-6 py-2.5 text-xs font-bold text-ink-3 transition hover:text-ink"
                : "tap cta mt-6 w-full rounded-2xl bg-brand py-3.5 text-sm font-bold text-white transition"
            }
          >
            {t(shown === "ask" ? "welcome.later" : "pwa.gotIt")}
          </button>
        )}
      </section>
    </div>,
    document.body,
  );
}
