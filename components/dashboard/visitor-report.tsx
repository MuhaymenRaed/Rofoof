"use client";

import { useState, useTransition } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { BarList, Plot, SplitBar } from "@/components/dashboard/charts";
import { loadVisitorReportAction } from "@/lib/actions/dashboard";
import { pageName, PERIOD_KEY, REPORT_PERIODS, type ReportPeriod, type VisitorReport as Report } from "@/lib/visitors";
import type { VisitorReportResult } from "@/lib/data/visitors";

const count = (n: number) => n.toLocaleString("en-US");
/** "2026-12-05" as "5/12": the way a date is written here. */
const shortDay = (day: string) => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`;
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** How a number moved against the period before it. */
function Delta({ now, before }: { now: number; before: number }) {
  const { t } = useCatalog();
  if (before === 0) return <span className="text-[11px] font-semibold text-ink-2">{t("dash.report.noPrevious")}</span>;
  const change = Math.round(((now - before) / before) * 100);
  const tone = change > 0 ? "text-emerald-700 dark:text-emerald-400" : change < 0 ? "text-red-600 dark:text-red-400" : "text-ink-2";
  return (
    <span className="text-[11px] font-semibold text-ink-2">
      <b dir="ltr" className={`tabular-nums ${tone}`}>
        {change > 0 ? "▲ +" : change < 0 ? "▼ " : ""}
        {change}%
      </b>{" "}
      {t("dash.report.vsPrevious")}
    </span>
  );
}

/**
 * Who has been in the shop: how many, when, on which pages, and how many of
 * them ordered. The numbers are page_views and orders over the picked period,
 * with the same stretch before it to compare against.
 */
export function VisitorReport({ initial, initialDays }: { initial: VisitorReportResult; initialDays: ReportPeriod }) {
  const { t } = useCatalog();
  const [days, setDays] = useState<ReportPeriod>(initialDays);
  const [result, setResult] = useState(initial);
  const [pending, startTransition] = useTransition();

  function pick(next: ReportPeriod) {
    if (next === days) return;
    setDays(next);
    startTransition(async () => {
      const res = await loadVisitorReportAction(next).catch(() => ({ ok: false as const, error: "failed" as const }));
      setResult(res);
    });
  }

  return (
    <section className="rounded-2xl border border-line-2 bg-surface card-shadow">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-2 p-5">
        <div>
          <h2 className="text-sm font-extrabold text-ink">{t("dash.report.title")}</h2>
          <p className="mt-0.5 text-[11px] text-ink-2">{t("dash.report.hint")}</p>
        </div>
        <div role="radiogroup" aria-label={t("dash.report.period")} className="flex gap-1 rounded-xl border border-line p-1">
          {REPORT_PERIODS.map((d) => (
            <button
              key={d}
              type="button"
              role="radio"
              aria-checked={d === days}
              onClick={() => pick(d)}
              className={`tap rounded-lg px-3 py-1.5 text-[11px] font-bold transition ${
                d === days ? "bg-brand text-white" : "text-ink-2 hover:bg-surface-2 hover:text-brand"
              }`}
            >
              {t(PERIOD_KEY[d])}
            </button>
          ))}
        </div>
      </div>

      {result.ok ? (
        <div className={`transition-opacity ${pending ? "opacity-55" : ""}`} aria-busy={pending}>
          <Figures report={result.report} days={days} />
        </div>
      ) : (
        <p role="alert" className="p-5 text-[13px] font-semibold leading-relaxed text-amber-700 dark:text-amber-400">
          {t(result.error === "migration_missing" ? "dash.report.missing" : "dash.report.failed")}
        </p>
      )}
    </section>
  );
}

function Figures({ report, days }: { report: Report; days: ReportPeriod }) {
  const { t, lang, categories } = useCatalog();
  const today = report.days[report.days.length - 1];
  const rate = report.visitors > 0 ? (report.orders / report.visitors) * 100 : 0;
  const busiest = report.hours.indexOf(Math.max(...report.hours));
  const quiet = report.visits === 0;

  const tiles = [
    {
      label: t("dash.visitors"),
      value: count(report.visitors),
      note: <Delta now={report.visitors} before={report.previous.visitors} />,
    },
    {
      label: t("dash.report.pagesOpened"),
      value: count(report.visits),
      note: <Delta now={report.visits} before={report.previous.visits} />,
    },
    {
      label: t("dash.report.orders"),
      value: count(report.orders),
      note: <Delta now={report.orders} before={report.previous.orders} />,
    },
    {
      label: t("dash.report.rate"),
      value: `${rate.toFixed(rate < 10 ? 1 : 0)}%`,
      note: <span className="text-[11px] font-semibold text-ink-2">{t("dash.report.rateHint")}</span>,
    },
  ];

  return (
    <div className="space-y-7 p-5">
      <dl className="grid grid-cols-2 gap-x-5 gap-y-5 lg:grid-cols-4">
        {tiles.map((x) => (
          <div key={x.label} className="border-s-2 border-[var(--chart-1)] ps-3">
            <dt className="text-[12px] font-semibold text-ink-2">{x.label}</dt>
            <dd className="mt-0.5 text-2xl font-black text-ink">{x.value}</dd>
            <dd className="mt-0.5">{x.note}</dd>
          </div>
        ))}
      </dl>

      {quiet ? (
        <p className="rounded-xl bg-surface-2/60 px-4 py-6 text-center text-[13px] font-semibold text-ink-2">{t("dash.report.empty")}</p>
      ) : (
        <>
          <div>
            <h3 className="text-[13px] font-extrabold text-ink">{t("dash.report.byDay")}</h3>
            {today && (
              <p className="mt-0.5 text-[11px] font-semibold text-ink-2">
                {t("dash.report.today").replace("{n}", count(today.visitors)).replace("{o}", count(today.orders))}
              </p>
            )}
            <Plot
              form="line"
              name={t("dash.report.visitorUnit")}
              every={days === 7 ? 1 : days === 30 ? 5 : 15}
              points={report.days.map((d) => ({
                label: shortDay(d.day),
                value: d.visitors,
                more: [
                  { name: t("dash.report.pageUnit"), value: d.visits },
                  { name: t("dash.report.orderUnit"), value: d.orders },
                ],
              }))}
            />
          </div>

          <div className="grid gap-7 lg:grid-cols-2">
            <div>
              <h3 className="text-[13px] font-extrabold text-ink">{t("dash.report.byHour")}</h3>
              <p className="mt-0.5 text-[11px] font-semibold text-ink-2">
                {t("dash.report.busiest").replace("{from}", hourLabel(busiest)).replace("{to}", hourLabel((busiest + 1) % 24))}
              </p>
              <Plot
                form="columns"
                name={t("dash.report.pageUnit")}
                every={6}
                points={report.hours.map((v, h) => ({ label: hourLabel(h), value: v }))}
              />
            </div>
            <div>
              <h3 className="text-[13px] font-extrabold text-ink">{t("dash.report.newOrBack")}</h3>
              <p className="mb-4 mt-0.5 text-[11px] font-semibold text-ink-2">{t("dash.report.newOrBackHint")}</p>
              <SplitBar
                parts={[
                  { name: t("dash.report.new"), value: report.newVisitors },
                  { name: t("dash.report.back"), value: Math.max(0, report.visitors - report.newVisitors) },
                ]}
              />
            </div>
          </div>

          <div>
            <h3 className="text-[13px] font-extrabold text-ink">{t("dash.report.pages")}</h3>
            <p className="mb-4 mt-0.5 text-[11px] font-semibold text-ink-2">{t("dash.report.pagesHint")}</p>
            <div className="grid gap-x-7 gap-y-3 sm:grid-cols-2">
              {[report.pages.slice(0, 5), report.pages.slice(5, 10)].map(
                (half, i) =>
                  half.length > 0 && (
                    <BarList
                      key={i}
                      // Both columns on one scale, set by the most visited page.
                      max={report.pages[0].visitors}
                      rows={half.map((p) => ({
                        key: p.path,
                        name: pageName(p.path, categories, t, lang),
                        value: p.visitors,
                        title: `${count(p.visits)} ${t("dash.report.pageUnit")}`,
                      }))}
                    />
                  ),
              )}
            </div>
          </div>

          <details className="group">
            <summary className="tap cursor-pointer text-[12px] font-bold text-brand">{t("dash.report.table")}</summary>
            <div className="mt-3 max-h-72 overflow-y-auto rounded-xl border border-line-2">
              <table className="w-full text-start text-[12px] tabular-nums">
                <thead className="sticky top-0 bg-surface-2 text-ink-2">
                  <tr>
                    {([t("dash.report.day"), t("dash.visitors"), t("dash.report.pagesOpened"), t("dash.report.orders")]).map((h) => (
                      <th key={h} scope="col" className="px-3 py-2 text-start font-bold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-2 text-ink">
                  {[...report.days].reverse().map((d) => (
                    <tr key={d.day}>
                      <th scope="row" className="px-3 py-2 text-start font-semibold">
                        {shortDay(d.day)}
                      </th>
                      <td className="px-3 py-2">{count(d.visitors)}</td>
                      <td className="px-3 py-2">{count(d.visits)}</td>
                      <td className="px-3 py-2">{count(d.orders)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      <div className="border-t border-line-2 pt-5">
        <h3 className="text-[13px] font-extrabold text-ink">{t("dash.report.clients")}</h3>
        <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
          {(
            [
              ["dash.report.clientsTotal", report.clients.total],
              ["dash.report.clientsNew", report.clients.fresh],
              ["dash.report.clientsBuyers", report.clients.buyers],
              ["dash.report.clientsRepeat", report.clients.repeat],
            ] as const
          ).map(([key, value]) => (
            <div key={key}>
              <dt className="text-[11px] font-semibold text-ink-2">{t(key)}</dt>
              <dd className="text-lg font-black text-ink">{count(value)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
