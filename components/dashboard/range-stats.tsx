"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useStore } from "@/components/providers/store-provider";
import { TrendIcon, UsersIcon } from "@/components/dashboard/dash-icons";
import { ChevronEnd } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { loadRangeStatsAction } from "@/lib/actions/dashboard";
import type { RangeGrain, RangeStats } from "@/lib/data/dashboard";
import type { DictKey } from "@/lib/i18n";
import { reportHref, type Period } from "@/lib/visitors";

const GRAINS: { id: RangeGrain; key: DictKey }[] = [
  { id: "day", key: "dash.daily" },
  { id: "month", key: "dash.monthly" },
  { id: "year", key: "dash.yearly" },
];

const pad = (n: number) => String(n).padStart(2, "0");

/** Local-time period bounds for the picked value, as ISO strings. */
function boundsFor(grain: RangeGrain, value: string): { from: string; to: string } {
  if (grain === "day") {
    const [y, m, d] = value.split("-").map(Number);
    return {
      from: new Date(y, m - 1, d, 0, 0, 0).toISOString(),
      to: new Date(y, m - 1, d, 23, 59, 59, 999).toISOString(),
    };
  }
  if (grain === "month") {
    const [y, m] = value.split("-").map(Number);
    return {
      from: new Date(y, m - 1, 1, 0, 0, 0).toISOString(),
      to: new Date(y, m, 0, 23, 59, 59, 999).toISOString(),
    };
  }
  const y = Number(value);
  return {
    from: new Date(y, 0, 1, 0, 0, 0).toISOString(),
    to: new Date(y, 11, 31, 23, 59, 59, 999).toISOString(),
  };
}

/** The picked value as whole days, both included: what visitors are counted by. */
function daysOf(grain: RangeGrain, value: string): Period {
  if (grain === "day") return { from: value, to: value };
  if (grain === "year") return { from: `${value}-01-01`, to: `${value}-12-31` };
  const [y, m] = value.split("-").map(Number);
  return { from: `${value}-01`, to: `${value}-${pad(new Date(y, m, 0).getDate())}` };
}

/** Default picker value for a grain (today / this month / this year). */
function defaultValue(grain: RangeGrain): string {
  const now = new Date();
  if (grain === "day") return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  if (grain === "month") return `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  return String(now.getFullYear());
}

/**
 * Replaces the fixed "last 30 days" view: the admin picks a specific day,
 * month or year and every metric + the chart re-scope to it.
 */
export function RangeStats() {
  const { t, lang } = useStore();
  const [grain, setGrain] = useState<RangeGrain>("month");
  /**
   * Empty until mounted, then resolved from the clock.
   *
   * This panel is prerendered, so picking the default period during render read
   * the clock on the SERVER and baked the BUILD month into the static HTML. The
   * client computes the real one, so from the moment the calendar rolled past
   * the month the site was built in, every dashboard load hydrated with a
   * different <input value> than it was sent — a mismatch that only got worse
   * the longer a build stayed up.
   */
  const [value, setValue] = useState("");
  const [stats, setStats] = useState<RangeStats | null>(null);
  const [pending, startTransition] = useTransition();

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => setValue((v) => v || defaultValue("month")), []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // Reload whenever the period changes (and once the default has landed).
  useEffect(() => {
    if (!value) return;
    const { from, to } = boundsFor(grain, value);
    startTransition(async () => {
      const res = await loadRangeStatsAction(from, to, grain, daysOf(grain, value));
      setStats(res);
    });
  }, [grain, value]);

  function pickGrain(next: RangeGrain) {
    setGrain(next);
    setValue(defaultValue(next));
  }

  const cards: { key: DictKey; value: string }[] = [
    { key: "dash.revenue", value: formatPrice(stats?.revenue ?? 0, lang) },
    { key: "dash.ordersCount", value: String(stats?.orders ?? 0) },
    { key: "dash.avgOrder", value: formatPrice(stats?.avgOrder ?? 0, lang) },
    { key: "status.delivered", value: String(stats?.delivered ?? 0) },
  ];

  // Everyone who opened the shop in the picked period: the first two figures of
  // the visitors report, under the names they have there. A dash, never a zero,
  // for days when not everybody was being counted.
  const visits = stats?.audience;
  const seen = visits?.ok && visits.counted ? visits : null;
  const visitCards: { key: DictKey; value: string }[] = [
    { key: "dash.visitors", value: seen ? seen.visitors.toLocaleString("en-US") : "—" },
    { key: "dash.report.pagesOpened", value: seen ? seen.visits.toLocaleString("en-US") : "—" },
  ];
  const visitsNote =
    visits && !visits.ok
      ? t(visits.error === "migration_missing" ? "dash.report.missing" : "dash.report.failed")
      : [
          (seen || !visits) && t("dash.visitorsHint"),
          visits?.since && t("dash.visitsSince").replace("{day}", visits.since.split("-").reverse().join("/")),
        ]
          .filter(Boolean)
          .join(" ");

  return (
    <section className="mb-5 rounded-2xl border border-line-2 bg-surface p-5 card-shadow">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-extrabold text-ink">{t("dash.periodStats")}</h2>

        <div className="ms-auto flex flex-wrap items-center gap-2">
          {/* Grain switch */}
          <div className="flex gap-1 rounded-xl border border-line p-1">
            {GRAINS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => pickGrain(g.id)}
                aria-pressed={grain === g.id}
                className={`tap rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                  grain === g.id
                    ? "bg-brand text-white"
                    : "text-ink-2 hover:bg-surface-2 hover:text-brand"
                }`}
              >
                {t(g.key)}
              </button>
            ))}
          </div>

          {/* Period picker — type follows the grain */}
          {grain === "year" ? (
            <input
              type="number"
              min={2020}
              max={2100}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-label={t("dash.periodStats")}
              className="dash-input h-9 w-28"
            />
          ) : (
            <input
              type={grain === "day" ? "date" : "month"}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              aria-label={t("dash.periodStats")}
              className="dash-input h-9 w-auto"
            />
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className={`mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4 ${pending ? "opacity-60" : ""}`}>
        {cards.map((c) => (
          <div key={c.key} className="rounded-xl border border-line-2 bg-surface-2/40 p-3">
            <p className="text-[11px] font-semibold text-ink-3">{t(c.key)}</p>
            <p className="mt-1 text-lg font-black text-ink">{c.value}</p>
          </div>
        ))}
      </div>

      {/* Visitors — the same period as the money above, in its own teal block so
          the two kinds of number are not read as one row. All of it opens the
          full report on that same period. */}
      <Link
        href={value ? reportHref(daysOf(grain, value)) : "/dashboard/customers"}
        className={`tap-soft mt-3 block rounded-xl border border-teal-500/40 bg-teal-500/5 p-3 transition hover:border-teal-500 ${
          pending ? "opacity-60" : ""
        }`}
      >
        <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-bold text-teal-700 dark:text-teal-400">
          <UsersIcon size={13} />
          {t("dash.audience")}
          {/* What separates these from the all-time tiles further down. */}
          <span className="font-semibold text-ink-3">· {t("dash.inPeriod")}</span>
          <span className="ms-auto inline-flex items-center gap-0.5 text-xs">
            {t("dash.visitsDetails")}
            <ChevronEnd size={14} className="ltr:rotate-180" />
          </span>
        </p>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {visitCards.map((c) => (
            <div key={c.key} className="rounded-xl border border-line-2 bg-surface p-3">
              <p className="text-[11px] font-semibold text-ink-3">{t(c.key)}</p>
              <p className="mt-1 text-lg font-black text-ink">{c.value}</p>
            </div>
          ))}
        </div>
        {visitsNote && <p className="mt-2 text-[11px] leading-snug text-ink-2">{visitsNote}</p>}
      </Link>

      {/* What the goods themselves earned this period — delivery stripped out,
          with the delivery and gross figures beside it for context. */}
      <div
        className={`mt-3 flex flex-wrap items-center gap-4 rounded-xl border border-emerald-500/40 bg-emerald-500/6 p-4 ${
          pending ? "opacity-60" : ""
        }`}
      >
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500 text-white">
          <TrendIcon size={20} />
        </span>
        <div className="flex-1">
          <div className="text-xl font-black text-emerald-600">
            {formatPrice(stats?.productRevenue ?? 0, lang)}
          </div>
          <div className="text-xs font-semibold text-ink-3">{t("dash.productRevenue")}</div>
          <div className="mt-0.5 text-[11px] text-ink-3">{t("dash.productRevenueHint")}</div>
        </div>
        <div className="flex gap-5 text-end">
          <div>
            <div className="text-sm font-black text-ink">
              {formatPrice(stats?.deliveryRevenue ?? 0, lang)}
            </div>
            <div className="text-[11px] font-semibold text-ink-3">
              {t("dash.deliveryCollected")}
            </div>
          </div>
          <div>
            <div className="text-sm font-black text-ink">
              {formatPrice(stats?.revenue ?? 0, lang)}
            </div>
            <div className="text-[11px] font-semibold text-ink-3">{t("dash.grossRevenue")}</div>
          </div>
        </div>
      </div>

      {/* Series */}
      <div className={`mt-4 h-56 ${pending ? "opacity-60" : ""}`}>
        {stats && stats.series.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stats.series} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line-2)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 10, fill: "var(--ink-3)" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tick={{ fontSize: 10, fill: "var(--ink-3)" }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                cursor={{ fill: "color-mix(in srgb, var(--brand) 10%, transparent)" }}
                contentStyle={{
                  background: "var(--surface)",
                  border: "1px solid var(--line-2)",
                  borderRadius: 12,
                  fontSize: 12,
                }}
                formatter={(v) => formatPrice(Number(v ?? 0), lang)}
              />
              <Bar dataKey="value" fill="var(--brand)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="grid h-full place-items-center text-sm text-ink-3">{t("dash.empty")}</p>
        )}
      </div>
    </section>
  );
}
