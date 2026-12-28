"use client";

import { useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { usePush, useWho } from "@/components/layout/push-prompt";
import { Bell } from "@/components/icons";
import { disablePush, enablePush, openPushWindow } from "@/lib/push-client";

/** The foot of the bell: whether this phone gets notifications, and the switch. */
export function PushRow({ onLeave }: { onLeave: () => void }) {
  const { t } = useCatalog();
  const { view } = usePush();
  const who = useWho();
  const [working, setWorking] = useState(false);
  if (view === "unsupported") return null;

  const on = view === "on";
  const how = view === "install" || view === "blocked";

  async function press() {
    if (how) {
      onLeave();
      openPushWindow();
      return;
    }
    setWorking(true);
    if (on) await disablePush();
    else {
      const result = await enablePush(who);
      // Its window says what went wrong, and what to do about it.
      if (result === "failed" || result === "blocked") {
        onLeave();
        openPushWindow();
      }
    }
    setWorking(false);
  }

  return (
    <div className="flex shrink-0 items-center gap-3 border-t border-line-2 px-4 py-3">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${on ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400" : "bg-brand-soft text-brand"}`}>
        <Bell size={16} />
      </span>
      <p className="min-w-0 flex-1 text-pretty text-[12px] font-bold leading-snug text-ink-2">
        {t(on ? "push.row.on" : view === "blocked" ? "push.blocked.title" : view === "install" ? "push.install.title" : "push.row.ask")}
      </p>
      <button
        type="button"
        onClick={press}
        disabled={working}
        className={`tap shrink-0 rounded-xl px-3.5 py-2 text-[12px] font-extrabold transition disabled:opacity-60 ${
          on ? "text-ink-3 hover:bg-surface-2 hover:text-ink" : "cta bg-brand text-white"
        }`}
      >
        {t(on ? "push.row.off" : how ? "push.row.how" : working ? "push.working" : "push.row.enable")}
      </button>
    </div>
  );
}
