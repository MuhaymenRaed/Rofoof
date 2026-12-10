"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers/store-provider";
import { SeasonIntro, SnowField } from "@/components/season/snow-field";
import { Check, Snowflake, Sparkles } from "@/components/icons";
import { updateSeasonAction } from "@/lib/actions/settings";
import { SEASONS, seasonDef, type SeasonId } from "@/lib/seasons";

/** The season to switch ON when the quick switch is flipped from off. */
const DEFAULT_SEASON = Object.keys(SEASONS)[0] as SeasonId;

/**
 * Switch the storefront's season, optimistically.
 *
 * The new value is shown at once (patchSiteSettings) so the switch answers the
 * finger, then saved; a failure puts the old value back and says why — above
 * all "run the migration", so a switch on an un-migrated database never sits
 * there looking flipped while the shop keeps snowing.
 */
function useSeasonSwitch() {
  const { t, siteSettings, patchSiteSettings } = useStore();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function setSeason(next: SeasonId) {
    const prev = siteSettings.season;
    if (next === prev) return;
    setError(null);
    patchSiteSettings({ season: next });
    startTransition(async () => {
      const res = await updateSeasonAction({ season: next });
      if (!res.ok) {
        patchSiteSettings({ season: prev });
        setError(res.error === "migration_missing" ? t("dash.migrationSeasonal") : t("checkout.error"));
        return;
      }
      router.refresh();
    });
  }

  return { season: siteSettings.season, setSeason, pending, error };
}

function Switch({
  on,
  onClick,
  label,
  disabled,
}: {
  on: boolean;
  onClick: () => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`tap relative h-6 w-11 shrink-0 rounded-full transition ${
        on ? "bg-emerald-500" : "bg-surface-3"
      } disabled:opacity-60`}
    >
      {/* Slides by transform, not by its inset: composited, no relayout. */}
      <span
        className={`absolute start-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
          on ? "translate-x-5 rtl:-translate-x-5" : ""
        }`}
      />
    </button>
  );
}

/**
 * The one-tap seasonal switch at the top of every dashboard page — the admin
 * should never have to go looking for the off switch for snow.
 */
export function SeasonQuickSwitch() {
  const { t } = useStore();
  const { season, setSeason, pending, error } = useSeasonSwitch();
  const on = season !== "none";
  const def = seasonDef(on ? season : DEFAULT_SEASON);

  return (
    <div className="w-full rounded-2xl border border-line-2 bg-surface p-2.5 lg:w-auto">
      <div className="flex items-center gap-3">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl transition ${
            on ? "bg-accent-2-soft text-accent-2" : "bg-surface-2 text-ink-3"
          }`}
        >
          <Snowflake size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-bold text-ink">{def ? t(def.labelKey) : ""}</span>
          <span className={`block text-[11px] font-semibold ${on ? "text-emerald-600" : "text-ink-3"}`}>
            {on ? t("season.on") : t("season.off")}
          </span>
        </span>
        <Switch
          on={on}
          disabled={pending}
          label={t("season.toggle")}
          onClick={() => setSeason(on ? "none" : DEFAULT_SEASON)}
        />
      </div>
      {error && <p className="mt-2 text-[11px] font-semibold text-red-500">{error}</p>}
    </div>
  );
}

/**
 * Dashboard → Storefront: pick the season (or none), see it, replay the
 * welcome flurry. New seasons appear here as soon as they are added to
 * lib/seasons.ts.
 */
export function SeasonPanel() {
  const { t } = useStore();
  const { season, setSeason, pending, error } = useSeasonSwitch();
  const [replay, setReplay] = useState(0);

  const options: { id: SeasonId; label: string; hint: string }[] = [
    { id: "none", label: t("season.none"), hint: t("season.noneHint") },
    ...Object.values(SEASONS).map((s) => ({ id: s.id, label: t(s.labelKey), hint: t(s.hintKey) })),
  ];

  return (
    <section className="rounded-2xl border border-line-2 bg-surface p-5 card-shadow">
      <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink">
        <Snowflake size={16} className="text-accent-2" />
        {t("season.title")}
      </h2>
      <p className="mt-1 text-[11px] leading-relaxed text-ink-3">{t("season.desc")}</p>

      <div role="radiogroup" aria-label={t("season.title")} className="mt-4 grid gap-2">
        {options.map((o) => {
          const selected = season === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={pending}
              onClick={() => setSeason(o.id)}
              className={`tap tap-soft flex items-start gap-3 rounded-2xl border p-3.5 text-start transition ${
                selected
                  ? "border-brand bg-brand-soft"
                  : "border-line-2 bg-surface-2/40 hover:border-brand-line"
              }`}
            >
              <span
                className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                  o.id === "none" ? "bg-surface-3 text-ink-3" : "bg-accent-2-soft text-accent-2"
                }`}
              >
                {o.id === "none" ? <Sparkles size={16} /> : <Snowflake size={17} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-[13px] font-bold text-ink">
                  {o.label}
                  {selected && o.id !== "none" && (
                    <span className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-600">
                      {t("offer.live")}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-ink-3">{o.hint}</span>
              </span>
              <span
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition ${
                  selected ? "border-brand bg-brand text-white" : "border-line"
                }`}
              >
                {selected && <Check size={12} />}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
          {error}
        </p>
      )}

      {/* A window onto the shop: the real snow, in a box the size of a hero. */}
      {season !== "none" && (
        <div className="mt-4">
          <div className="relative isolate h-36 overflow-hidden rounded-2xl border border-line-2 bg-bg">
            <SnowField role="hero" />
            <div className="absolute inset-x-6 bottom-5 rounded-xl border border-line-2 bg-surface/90 px-4 py-3 text-[11px] font-semibold text-ink-3">
              {t("season.previewCaption")}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setReplay((n) => n + 1)}
            className="tap mt-3 inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2 text-xs font-bold text-ink-2 transition hover:border-accent-2 hover:text-accent-2"
          >
            <Snowflake size={14} />
            {t("season.playIntro")}
          </button>
          {replay > 0 && <SeasonIntro replay={replay} />}
        </div>
      )}
    </section>
  );
}
