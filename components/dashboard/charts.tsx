"use client";

import { useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

/**
 * The dashboard's own small charts: one series each, drawn in plain HTML and
 * SVG. Time runs left to right in both languages, as on the revenue chart.
 */

export interface ChartPoint {
  /** under the axis */
  label: string;
  /** at the head of the readout, when the label alone doesn't say it all */
  title?: string;
  value: number;
  /** the rest of this point's numbers, for the readout */
  more?: { name: string; value: number }[];
}

const count = (n: number) => n.toLocaleString("en-US");
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
/** Where there is no room for "1,250,000". The readout has it in full. */
const short = (n: number) => (n < 10_000 ? count(n) : compact.format(n));

/** The top of the axis: a round number whose half is round too. */
function axisTop(max: number): number {
  if (max <= 4) return 4;
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].find((s) => s * power >= max)! * power;
}

/**
 * One series over time (`line`) or over a handful of slots (`columns`). The
 * readout follows a finger, a mouse or the arrow keys, and snaps to the nearest
 * point; the highest one is labelled without asking.
 */
export function Plot({
  points,
  form,
  name,
}: {
  points: ChartPoint[];
  form: "line" | "columns";
  /** what is being counted: "Visitors" */
  name: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const n = points.length;
  // As many labels as fit under the axis on a phone.
  const every = Math.ceil(n / 8);
  const max = Math.max(0, ...points.map((p) => p.value));
  const top = axisTop(max);
  const peak = max > 0 ? points.findIndex((p) => p.value === max) : -1;
  const x = (i: number) => ((i + 0.5) / n) * 100;
  const y = (v: number) => 100 - (v / top) * 100;

  const track = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - box.left) / box.width) * n))));
  };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    setActive((i) => Math.max(0, Math.min(n - 1, (i ?? (step > 0 ? -1 : n)) + step)));
  };

  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(2)} ${y(p.value).toFixed(2)}`).join("");
  // The points can change under a readout left open.
  const shown = active === null ? undefined : points[active];

  return (
    <div dir="ltr" className="flex gap-2 pt-5">
      <div aria-hidden="true" className="relative h-40 w-8 shrink-0 text-[10px] tabular-nums text-ink-2">
        {[top, top / 2, 0].map((v, i) => (
          <span key={i} className="absolute end-0 -translate-y-1/2" style={{ top: `${i * 50}%` }}>
            {short(v)}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div
          tabIndex={0}
          role="group"
          aria-label={name}
          onPointerMove={track}
          onPointerDown={track}
          onPointerLeave={() => setActive(null)}
          onKeyDown={keys}
          onBlur={() => setActive(null)}
          className="relative h-40 touch-pan-y rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[var(--chart-1)]"
        >
          {[0, 50, 100].map((at) => (
            <span key={at} aria-hidden="true" className="absolute inset-x-0 h-px bg-line" style={{ top: `${at}%` }} />
          ))}

          {form === "line" ? (
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
              <path d={`${line}L${x(n - 1).toFixed(2)} 100L${x(0).toFixed(2)} 100Z`} fill="var(--chart-1)" fillOpacity={0.1} />
              <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
          ) : (
            <span aria-hidden="true" className="absolute inset-0 flex items-end">
              {points.map((p, i) => (
                <span key={i} className={`flex h-full flex-1 items-end justify-center px-px ${i === active ? "bg-ink/5" : ""}`}>
                  <span className="w-full max-w-6 rounded-t-[4px] bg-[var(--chart-1)]" style={{ height: `${(p.value / top) * 100}%` }} />
                </span>
              ))}
            </span>
          )}

          {peak >= 0 && !shown && (
            <span
              aria-hidden="true"
              className="absolute -translate-x-1/2 -translate-y-full pb-1 text-[11px] font-extrabold tabular-nums text-ink"
              style={{ left: `clamp(1rem, ${x(peak)}%, calc(100% - 1rem))`, top: `${y(max)}%` }}
            >
              {short(max)}
            </span>
          )}
          {form === "line" && n > 0 && (
            <>
              {shown && <span aria-hidden="true" className="absolute inset-y-0 w-px bg-ink-3" style={{ left: `${x(active!)}%` }} />}
              <span
                aria-hidden="true"
                className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[var(--chart-1)] ring-2 ring-surface"
                style={{ left: `${x(shown ? active! : n - 1)}%`, top: `${y((shown ?? points[n - 1]).value)}%` }}
              />
            </>
          )}
          {shown && (
            <div
              role="status"
              className="pointer-events-none absolute bottom-full z-10 mb-1 min-w-28 -translate-x-1/2 rounded-xl border border-line bg-surface px-3 py-2 text-center text-[11px] shadow-lg"
              style={{ left: `clamp(3.5rem, ${x(active!)}%, calc(100% - 3.5rem))` }}
            >
              <p className="font-semibold text-ink-2">{shown.title ?? shown.label}</p>
              <p dir="auto" className="mt-0.5 whitespace-nowrap text-ink-2">
                <b className="text-sm text-ink">{count(shown.value)}</b> {name}
              </p>
              {shown.more?.map((m) => (
                <p key={m.name} dir="auto" className="whitespace-nowrap text-ink-2">
                  <b className="text-ink">{count(m.value)}</b> {m.name}
                </p>
              ))}
            </div>
          )}
        </div>
        <div aria-hidden="true" className="relative mt-1.5 h-4 text-[10px] tabular-nums text-ink-2">
          {points.map((p, i) =>
            i % every === 0 ? (
              <span key={i} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: `${x(i)}%` }}>
                {p.label}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </div>
  );
}

export interface BarRow {
  key: string;
  name: ReactNode;
  value: number;
  /** a second number, in words, at the end of the line */
  note?: string;
}

/** Named amounts, longest first: a bar for each, its number at the tip. */
export function BarList({
  rows,
  max,
}: {
  rows: BarRow[];
  /** the value a full bar stands for */
  max: number;
}) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key}>
          <span className="flex items-baseline justify-between gap-3 text-[12px]">
            <span className="min-w-0 truncate font-semibold text-ink">{r.name}</span>
            {r.note && <span className="shrink-0 text-[11px] tabular-nums text-ink-2">{r.note}</span>}
          </span>
          <span className="mt-1 flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 rounded-e-[4px] bg-[var(--chart-1)]" style={{ width: `${Math.max(1, (r.value / Math.max(1, max)) * 82)}%` }} />
            <span className="text-[11px] font-extrabold tabular-nums text-ink-2">{count(r.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** One whole in two parts, each named with its amount and its share. */
export function SplitBar({ parts }: { parts: [{ name: string; value: number }, { name: string; value: number }] }) {
  const total = parts[0].value + parts[1].value;
  const share = (v: number) => (total > 0 ? Math.round((v / total) * 100) : 0);
  return (
    <div>
      <span aria-hidden="true" className="flex h-2 gap-0.5 overflow-hidden rounded-full">
        {total === 0 ? (
          <span className="flex-1 bg-surface-3" />
        ) : (
          parts.map((p, i) =>
            p.value > 0 ? <span key={p.name} style={{ flexGrow: p.value, background: `var(--chart-${i + 1})` }} /> : null,
          )
        )}
      </span>
      <dl className="mt-3 space-y-1.5 text-[12px]">
        {parts.map((p, i) => (
          <div key={p.name} className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-[3px]" style={{ background: `var(--chart-${i + 1})` }} />
            <dt className="flex-1 font-semibold text-ink-2">{p.name}</dt>
            <dd className="font-extrabold tabular-nums text-ink">
              {count(p.value)} <span className="font-semibold text-ink-2">({share(p.value)}%)</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
