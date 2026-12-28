"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { AudioField } from "@/components/dashboard/audio-field";
import { Switch } from "@/components/ui/switch";
import { Sound } from "@/components/icons";
import { saveHomeMusicAction } from "@/lib/actions/sections";
import { DEFAULT_VOLUME, HOME_SECTION, emptySectionStyle, type HomeMusic } from "@/lib/sections";
import type { DictKey } from "@/lib/i18n";

type Slot = "intro" | "music";
const SLOTS: { id: Slot; title: DictKey; hint: DictKey }[] = [
  { id: "intro", title: "dash.music.intro", hint: "dash.music.introHint" },
  { id: "music", title: "dash.music.long", hint: "dash.music.longHint" },
];

/** A slider being dragged is saved once it has stopped for this long. */
const SETTLE_MS = 700;

/**
 * The shop's two tracks: a short one that greets the visitor as the site opens,
 * and a long one that carries on after it, on every page. Each saves by itself
 * the moment it changes — there is nothing here worth a second button.
 */
export function HomeMusicPanel() {
  const { t, sectionStyles } = useCatalog();
  const router = useRouter();
  const saved = sectionStyles[HOME_SECTION] ?? emptySectionStyle(HOME_SECTION);
  const [music, setMusic] = useState<HomeMusic>({
    intro: { url: saved.introUrl, title: saved.introTitle, active: saved.introActive, volume: saved.introVolume },
    music: { url: saved.musicUrl, title: saved.musicTitle, active: saved.musicActive, volume: saved.musicVolume },
  });
  /** what the shop has, to go back to when a save fails */
  const [stored, setStored] = useState(music);
  const [failed, setFailed] = useState<DictKey | null>(null);
  const [done, setDone] = useState<Slot | null>(null);
  const [pending, startTransition] = useTransition();
  const settle = useRef(0);
  useEffect(() => () => window.clearTimeout(settle.current), []);

  function save(slot: Slot, next: HomeMusic) {
    window.clearTimeout(settle.current);
    setFailed(null);
    setDone(null);
    setMusic(next);
    startTransition(async () => {
      const res = await saveHomeMusicAction(next).catch(() => ({ ok: false, error: "network" }) as const);
      if (!res.ok) {
        setMusic(stored);
        setFailed(res.error === "migration_missing" ? "dash.migrationSections" : "dash.saveFailed");
        return;
      }
      setStored(next);
      setDone(slot);
      router.refresh();
    });
  }

  return (
    <section className="rounded-2xl border border-line-2 bg-surface card-shadow">
      <div className="flex items-start gap-3 border-b border-line-2 p-5">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <Sound size={19} />
        </span>
        <div className="min-w-0">
          <h2 className="text-sm font-extrabold text-ink">{t("dash.music.title")}</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-3">{t("dash.music.hint")}</p>
        </div>
      </div>
      {failed && (
        <p role="alert" className="border-b border-line-2 bg-red-500/10 px-5 py-3 text-xs font-bold text-red-500">
          {t(failed)}
        </p>
      )}

      <div className="grid md:grid-cols-2 md:divide-x md:divide-line-2 rtl:md:divide-x-reverse">
        {SLOTS.map(({ id, title, hint }) => {
          const slot = music[id];
          const change = (patch: Partial<typeof slot>) => ({ ...music, [id]: { ...slot, ...patch } });
          return (
            <div key={id} className="border-line-2 p-5 max-md:not-first:border-t">
              <div className="mb-3.5 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-[13px] font-extrabold text-ink">{t(title)}</h3>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">{t(hint)}</p>
                </div>
                {slot.url && (
                  <Switch
                    on={slot.active}
                    disabled={pending}
                    label={t(title)}
                    onClick={() => save(id, change({ active: !slot.active }))}
                  />
                )}
              </div>
              <AudioField
                track={slot}
                disabled={pending}
                onTrack={(url) => save(id, change(url ? { url, active: true } : { url: "", title: "", active: false, volume: DEFAULT_VOLUME }))}
                onTitle={(value) => setMusic(change({ title: value }))}
                onTitleDone={() => {
                  if (slot.title !== stored[id].title) save(id, music);
                }}
                onVolume={(volume) => {
                  const next = change({ volume });
                  setMusic(next);
                  window.clearTimeout(settle.current);
                  settle.current = window.setTimeout(() => save(id, next), SETTLE_MS);
                }}
              />
              {done === id && !pending && (
                <p role="status" className="mt-3 animate-settle text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                  {t("dash.music.saved")}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
