"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { BarList, Plot, SplitBar, type BarRow, type ChartPoint } from "@/components/dashboard/charts";
import { loadShopReportAction } from "@/lib/actions/dashboard";
import { formatPrice } from "@/lib/format";
import { provinceCodes, provinceLabelKey } from "@/lib/provinces";
import { showQuery } from "@/lib/url-params";
import {
  DEVICE_KEY,
  daysIn,
  MEASURES,
  pageName,
  PRESET_COOKIE,
  PRESET_KEY,
  presetPeriod,
  PRESETS,
  shiftDay,
  SOURCE_KEY,
  type Amounts,
  type Measure,
  type Period,
  type Preset,
  type ShopReport,
} from "@/lib/visitors";
import type { ShopReportResult } from "@/lib/data/visitors";
import type { DictKey } from "@/lib/i18n";

const count = (n: number) => n.toLocaleString("en-US");
/** "2026-12-05" as "5/12": the way a date is written here. */
const shortDay = (day: string) => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`;
const fullDay = (day: string) => `${shortDay(day)}/${day.slice(0, 4)}`;
const hourLabel = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** Read by the page itself (app/dashboard/customers), hence a cookie. */
function remember(preset: Preset) {
  document.cookie = `${PRESET_COOKIE}=${preset}; Max-Age=31536000; Path=/dashboard; SameSite=Lax`;
}

/** One of a few, shown side by side. */
export function Choice<T extends string>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { id: T; name: string }[];
  value: T | null;
  onPick: (id: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-0.5 rounded-xl border border-line p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={o.id === value}
          onClick={() => onPick(o.id)}
          className={`tap flex-1 whitespace-nowrap rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition sm:px-3 ${
            o.id === value ? "bg-brand text-white" : "text-ink-2 hover:bg-surface-2 hover:text-brand"
          }`}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}

/**
 * One end of the period. The browser keeps what is being typed: a date is built
 * digit by digit, and writing the last whole one back would fight the keyboard.
 */
function DayField({ label, value, min, max, onPick }: { label: string; value: string; min: string; max: string; onPick: (day: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (input.current && input.current.value !== value) input.current.value = value;
  }, [value]);
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-[12px] font-bold text-ink-2 sm:flex-row sm:items-center sm:gap-2">
      {label}
      <input
        ref={input}
        type="date"
        defaultValue={value}
        min={min}
        max={max}
        onChange={(e) => e.target.value && e.target.validity.valid && onPick(e.target.value)}
        className="dash-input h-9 min-w-0 px-2 text-[12px]"
      />
    </label>
  );
}

/**
 * Who has been in the shop and what they bought, over any days the admin picks:
 * one tap for the usual periods, two dates for any other.
 */
export function VisitorReport({
  initial,
  initialPeriod,
  initialPreset,
  today: opened,
}: {
  initial: ShopReportResult;
  initialPeriod: Period;
  /** null when it opens on days that aren't one of the quick periods */
  initialPreset: Preset | null;
  today: string;
}) {
  const { t } = useCatalog();
  const [preset, setPreset] = useState<Preset | null>(initialPreset);
  const [period, setPeriod] = useState<Period>(initial.ok ? { from: initial.report.from, to: initial.report.to } : initialPeriod);
  const [result, setResult] = useState(initial);
  const [pending, startTransition] = useTransition();
  const latest = useRef(0);
  const first = result.ok ? result.report.first : "2020-01-01";
  // The page may have been open since yesterday.
  const today = period.to > opened ? period.to : opened;

  function show(next: Period, from: Preset | null) {
    const turn = ++latest.current;
    // The address asked for other days than the ones shown from here on.
    if (window.location.search) showQuery("", { replace: true });
    setPreset(from);
    if (from) remember(from);
    setPeriod({ from: next.from < first ? first : next.from, to: next.to });
    startTransition(async () => {
      const res = await loadShopReportAction(next.from, next.to).catch(() => ({ ok: false as const, error: "failed" as const }));
      // A newer pick is already on its way.
      if (turn !== latest.current) return;
      setResult(res);
      // Cut to what the shop has: "all" begins on the day of its first order.
      if (res.ok) setPeriod({ from: res.report.from, to: res.report.to });
    });
  }

  return (
    <section className="rounded-2xl border border-line-2 bg-surface card-shadow">
      <div className="space-y-4 border-b border-line-2 p-5">
        <div>
          <h2 className="text-sm font-extrabold text-ink">{t("dash.report.title")}</h2>
          <p className="mt-0.5 text-[11px] text-ink-2">{t("dash.report.hint")}</p>
        </div>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <Choice
            label={t("dash.report.period")}
            options={PRESETS.map((id) => ({ id, name: t(PRESET_KEY[id]) }))}
            value={preset}
            onPick={(id) => show(presetPeriod(id), id)}
          />
          {/* Moving one end past the other takes it along. */}
          <div className="flex items-center gap-3 lg:w-80">
            <DayField
              label={t("dash.report.from")}
              value={period.from}
              min={first}
              max={today}
              onPick={(day) => show({ from: day, to: day > period.to ? day : period.to }, null)}
            />
            <DayField
              label={t("dash.report.to")}
              value={period.to}
              min={first}
              max={today}
              onPick={(day) => show({ from: day < period.from ? day : period.from, to: day }, null)}
            />
          </div>
        </div>
      </div>

      {result.ok ? (
        <div className={`transition-opacity ${pending ? "opacity-55" : ""}`} aria-busy={pending}>
          <Figures report={result.report} today={today} />
        </div>
      ) : (
        <div role="alert" className="flex flex-wrap items-center gap-3 p-5">
          <p className="text-[13px] font-semibold leading-relaxed text-amber-700 dark:text-amber-400">
            {t(result.error === "migration_missing" ? "dash.report.missing" : "dash.report.failed")}
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={() => show(period, preset)}
            className="tap rounded-xl border border-line px-4 py-2 text-[12px] font-bold text-ink hover:border-brand hover:text-brand disabled:opacity-50"
          >
            {t("net.retry")}
          </button>
        </div>
      )}
    </section>
  );
}

function Block({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="text-[13px] font-extrabold text-ink">{title}</h3>
      {hint && <p className="mt-0.5 text-[11px] font-semibold text-ink-2">{hint}</p>}
      {children}
    </div>
  );
}

/** How a number moved against the period before it. */
function Delta({ now, before }: { now: number; before: number | null }) {
  const { t } = useCatalog();
  if (!before) return <>{t("dash.report.noPrevious")}</>;
  const change = Math.round(((now - before) / before) * 100);
  const tone = change > 0 ? "text-emerald-700 dark:text-emerald-400" : change < 0 ? "text-red-600 dark:text-red-400" : "";
  return (
    <>
      <b dir="ltr" className={`tabular-nums ${tone}`}>
        {change > 0 ? "▲ +" : change < 0 ? "▼ " : ""}
        {count(change)}%
      </b>{" "}
      {t("dash.report.vsPrevious")}
    </>
  );
}

function Tiles({ tiles }: { tiles: { label: string; value: string; unit?: string; note?: ReactNode }[] }) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-5 lg:grid-cols-4">
      {tiles.map((x) => (
        <div key={x.label} className="border-s-2 border-[var(--chart-1)] ps-3">
          <dt className="text-[12px] font-semibold text-ink-2">{x.label}</dt>
          <dd className="mt-0.5 text-xl font-black text-ink sm:text-2xl">
            {x.value}
            {x.unit && <span className="text-[11px] font-bold text-ink-2"> {x.unit}</span>}
          </dd>
          {x.note && <dd className="mt-0.5 text-[11px] font-semibold text-ink-2">{x.note}</dd>}
        </div>
      ))}
    </dl>
  );
}

/** The longest few, and the rest behind one tap. */
function TopList({ rows, show = 8 }: { rows: BarRow[]; show?: number }) {
  const { t } = useCatalog();
  const max = rows[0]?.value ?? 0;
  return (
    <div className="mt-4">
      <BarList rows={rows.slice(0, show)} max={max} />
      {rows.length > show && (
        <details className="mt-3">
          <summary className="tap cursor-pointer text-[12px] font-bold text-brand">
            {t("dash.report.more").replace("{n}", String(rows.length - show))}
          </summary>
          <div className="mt-3">
            <BarList rows={rows.slice(show)} max={max} />
          </div>
        </details>
      )}
    </div>
  );
}

/** What a point of the chart is called: under the axis, and in full. */
function pointName(report: ShopReport, i: number): { label: string; title: string } {
  const { at } = report.series[i];
  const day = at.slice(0, 10);
  const both = (name: string) => ({ label: name, title: name });
  if (report.grain === "hour") return both(hourLabel(Number(at.slice(11))));
  if (report.grain === "month") return both(`${Number(day.slice(5, 7))}/${day.slice(0, 4)}`);
  if (report.grain === "day") return both(shortDay(day));
  const next = report.series[i + 1];
  const last = next ? shiftDay(next.at.slice(0, 10), -1) : report.to;
  return { label: shortDay(day), title: last === day ? shortDay(day) : `${shortDay(day)} - ${shortDay(last)}` };
}

const OVER_KEY: Record<ShopReport["grain"], DictKey> = {
  hour: "dash.report.overHours",
  day: "dash.report.overDays",
  week: "dash.report.overWeeks",
  month: "dash.report.overMonths",
};

function Figures({ report, today }: { report: ShopReport; today: string }) {
  const { t, lang, categories } = useCatalog();
  const [wanted, setWanted] = useState<Measure | null>(null);

  const money = (n: number) => formatPrice(n, lang);
  /** An old order can hold a code the list no longer has: shown as it is. */
  const provinceName = (code: string | null) =>
    !code ? t("dash.report.noProvince") : (provinceCodes as readonly string[]).includes(code) ? t(provinceLabelKey(code)) : code;
  const names: Record<Measure, string> = { visitors: t("dash.visitors"), orders: t("dash.report.orders"), goods: t("dash.report.sales") };
  const units: Record<Measure, string> = { visitors: t("dash.report.visitorUnit"), orders: t("dash.report.orderUnit"), goods: t("currency") };

  // The first point visits were counted in: before it a zero would be a lie.
  const { since, series } = report;
  const countedFrom = !report.counted ? series.length : since ? series.findIndex((_, i) => !series[i + 1] || series[i + 1].at > since) : 0;
  const measures = MEASURES.filter((m) => m !== "visitors" || report.counted);
  // Two or three days of visits are no line yet; the orders go all the way back.
  const usual: Measure = series.length - countedFrom > 3 ? "visitors" : "orders";
  const measure = wanted && measures.includes(wanted) ? wanted : usual;

  const point = (name: { label: string; title?: string }, a: Amounts, visitsKnown = true): ChartPoint => ({
    ...name,
    value: a[measure],
    more: measures.filter((m) => m !== measure && (m !== "visitors" || visitsKnown)).map((m) => ({ name: units[m], value: a[m] })),
  });
  const points = series.map((x, i) => point(pointName(report, i), x, i >= countedFrom)).slice(measure === "visitors" ? countedFrom : 0);
  const busiest = report.hours.reduce((best, a, h) => (a[measure] > report.hours[best][measure] ? h : best), 0);
  // An average Friday takes at least two of them.
  const weekdays = daysIn({ from: (measure === "visitors" && since) || report.from, to: report.to }) >= 14;
  const hours = report.grain !== "hour";

  const rate = report.visitors > 0 ? (report.countedOrders / report.visitors) * 100 : 0;
  const each = report.visitors > 0 ? report.visits / report.visitors : 0;
  const quiet = report.visits === 0 && report.orders === 0;

  return (
    <div className="space-y-8 p-5">
      {since && (
        <p className="rounded-xl bg-surface-2/60 px-4 py-3 text-[12px] font-semibold leading-relaxed text-ink-2">
          {t(report.counted ? "dash.report.since" : "dash.report.notCounted").replace("{day}", fullDay(since))}
        </p>
      )}

      {report.counted && (
        <Block title={t("dash.visits")}>
          <Tiles
            tiles={[
              { label: t("dash.visitors"), value: count(report.visitors), note: <Delta now={report.visitors} before={report.previous.visitors} /> },
              { label: t("dash.report.pagesOpened"), value: count(report.visits), note: <Delta now={report.visits} before={report.previous.visits} /> },
              { label: t("dash.report.pagesEach"), value: each.toFixed(1), note: t("dash.report.pagesEachHint") },
              { label: t("dash.report.rate"), value: `${rate.toFixed(rate < 10 ? 1 : 0)}%`, note: t("dash.report.rateHint") },
            ]}
          />
        </Block>
      )}

      <Block title={t("dash.report.sales")}>
        <Tiles
          tiles={[
            { label: t("dash.report.orders"), value: count(report.orders), note: <Delta now={report.orders} before={report.previous.orders} /> },
            { label: t("dash.report.sales"), value: count(report.goods), unit: t("currency"), note: <Delta now={report.goods} before={report.previous.goods} /> },
            {
              label: t("dash.report.average"),
              value: count(report.orders > 0 ? Math.round(report.goods / report.orders) : 0),
              unit: t("currency"),
              note: t("dash.report.averageHint"),
            },
            {
              label: t("dash.report.pieces"),
              value: count(report.pieces),
              note: t("dash.report.piecesHint").replace("{n}", (report.orders > 0 ? report.pieces / report.orders : 0).toFixed(1)),
            },
          ]}
        />
        <dl className="mt-5 flex flex-wrap gap-x-7 gap-y-2 text-[12px]">
          {(
            [
              ["dash.report.delivery", money(report.delivery)],
              ["dash.report.discount", money(report.discount)],
              ["dash.report.customOrders", count(report.customOrders)],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="flex gap-1.5">
              <dt className="font-semibold text-ink-2">{t(key)}</dt>
              <dd className="font-extrabold tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>
      </Block>

      {quiet ? (
        <p className="rounded-xl bg-surface-2/60 px-4 py-6 text-center text-[13px] font-semibold text-ink-2">{t("dash.report.empty")}</p>
      ) : (
        <>
          <div className="space-y-7 border-t border-line-2 pt-6">
            {/* One switch for the three charts under it. */}
            <div className="sm:w-80">
              <Choice label={t("dash.report.measure")} options={measures.map((id) => ({ id, name: names[id] }))} value={measure} onPick={setWanted} />
            </div>
            <Block
              title={`${names[measure]} ${t(OVER_KEY[report.grain])}`}
              hint={hours && report.to === today ? t("dash.report.unfinished") : undefined}
            >
              <Plot form={hours ? "line" : "columns"} name={units[measure]} points={points} />
            </Block>
            {(hours || weekdays) && (
              <div className={`grid gap-7 ${weekdays ? "lg:grid-cols-2" : ""}`}>
                <Block
                  title={t("dash.report.byHour")}
                  hint={t("dash.report.busiest").replace("{from}", hourLabel(busiest)).replace("{to}", hourLabel((busiest + 1) % 24))}
                >
                  <Plot form="columns" name={units[measure]} points={report.hours.map((a, h) => point({ label: hourLabel(h) }, a))} />
                </Block>
                {weekdays && (
                  <Block title={t("dash.report.byWeekday")} hint={t("dash.report.byWeekdayHint")}>
                    <Plot
                      form="columns"
                      name={units[measure]}
                      points={t("dash.report.weekdays").split(",").map((label, i) => point({ label }, report.weekdays[i]))}
                    />
                  </Block>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-x-10 gap-y-8 border-t border-line-2 pt-6 lg:grid-cols-2">
            {report.visitors > 0 && (
              <Block title={t("dash.report.newOrBack")} hint={t("dash.report.newOrBackHint")}>
                <div className="mt-4">
                  <SplitBar
                    parts={[
                      { name: t("dash.report.new"), value: report.newVisitors },
                      { name: t("dash.report.back"), value: Math.max(0, report.visitors - report.newVisitors) },
                    ]}
                  />
                </div>
              </Block>
            )}
            {report.buyers > 0 && (
              <Block title={t("dash.report.buyers").replace("{n}", count(report.buyers))} hint={t("dash.report.buyersHint")}>
                <div className="mt-4">
                  <SplitBar
                    parts={[
                      { name: t("dash.report.firstOrder"), value: report.newBuyers },
                      { name: t("dash.report.orderedBefore"), value: report.buyers - report.newBuyers },
                    ]}
                  />
                </div>
              </Block>
            )}

            {report.products.length > 0 && (
              <Block title={t("dash.report.products")} hint={t("dash.report.productsHint")}>
                <TopList
                  rows={report.products.map((p) => ({
                    key: p.id,
                    name: (lang === "ar" ? p.nameAr : p.nameEn) || p.nameAr,
                    value: p.pieces,
                    note: money(p.goods),
                  }))}
                />
              </Block>
            )}
            {report.provinces.length > 0 && (
              <Block title={t("dash.report.provinces")} hint={t("dash.report.provincesHint")}>
                <TopList
                  rows={report.provinces.map((p) => ({
                    key: p.code ?? "",
                    name: provinceName(p.code),
                    value: p.orders,
                    note: money(p.goods),
                  }))}
                />
              </Block>
            )}

            {report.pages.length > 0 && (
              <Block title={t("dash.report.pages")} hint={t("dash.report.pagesHint")}>
                <TopList
                  rows={report.pages.map((p) => ({
                    key: p.path,
                    name: pageName(p.path, categories, t, lang),
                    value: p.visitors,
                    note: t("dash.report.opened").replace("{n}", count(p.visits)),
                  }))}
                />
              </Block>
            )}
            {report.counted && (
              <Block title={t("dash.report.sources")} hint={t(report.sources.length > 0 ? "dash.report.sourcesHint" : "dash.report.sourcesNone")}>
                {report.sources.length > 0 && (
                  <TopList show={5} rows={report.sources.map((s) => ({ key: s.name, name: s.name in SOURCE_KEY ? t(SOURCE_KEY[s.name]) : s.name, value: s.visitors }))} />
                )}
                {report.devices.length > 0 && (
                  <div className="mt-7">
                    <Block title={t("dash.report.devices")}>
                      <TopList rows={report.devices.map((d) => ({ key: d.name, name: d.name in DEVICE_KEY ? t(DEVICE_KEY[d.name]) : d.name, value: d.visitors }))} />
                    </Block>
                  </div>
                )}
              </Block>
            )}
          </div>

          <details>
            <summary className="tap cursor-pointer text-[12px] font-bold text-brand">{t("dash.report.table")}</summary>
            <div className="mt-3 max-h-80 overflow-auto rounded-xl border border-line-2">
              <table className="w-full text-start text-[12px] tabular-nums">
                <thead className="sticky top-0 bg-surface-2 text-ink-2">
                  <tr>
                    {[t("dash.report.when"), names.visitors, t("dash.report.pagesOpened"), names.orders, names.goods].map((h) => (
                      <th key={h} scope="col" className="px-3 py-2 text-start font-bold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-2 text-ink">
                  {series
                    .map((x, i) => (
                      <tr key={x.at}>
                        <th scope="row" className="whitespace-nowrap px-3 py-2 text-start font-semibold">
                          <bdi>{pointName(report, i).title}</bdi>
                        </th>
                        <td className="px-3 py-2">{i < countedFrom ? "-" : count(x.visitors)}</td>
                        <td className="px-3 py-2">{i < countedFrom ? "-" : count(x.visits)}</td>
                        <td className="px-3 py-2">{count(x.orders)}</td>
                        <td className="px-3 py-2">{count(x.goods)}</td>
                      </tr>
                    ))
                    .reverse()}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}

      <div className="border-t border-line-2 pt-6">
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
