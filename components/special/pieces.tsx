"use client";

import Image from "next/image";
import { useState } from "react";
import { RetryImage } from "@/components/ui/retry-image";
import { Award, Cube, Gift, Heart, Snowflake, Sound, Sparkles, Star, Zap } from "@/components/icons";
import { SHEET, type PieceSize } from "@/lib/special";
import { useCatalog } from "@/components/providers/store-provider";

type CSSVars = React.CSSProperties & Record<string, string | number>;

/**
 * What a special order looks like when it arrives, drawn from the customer's
 * own pictures: the printed sticker sheet, a pinned brooch, a key-ring medal, a
 * hung poster. Used in the order window (blob previews, before anything is
 * uploaded) and on the admin's order board (the stored artwork), so the shop
 * makes exactly what the customer was shown.
 */

/** A design picture, from the browser's memory or from storage. */
function Art({ src, remote, sizes, className }: { src: string; remote?: boolean; sizes: string; className?: string }) {
  if (remote) return <RetryImage src={src} alt="" fill sizes={sizes} className={className ?? "object-cover"} />;
  // A blob preview: nothing to retry, nothing for the image loader to resize.
  return <Image src={src} alt="" fill sizes={sizes} unoptimized className={className ?? "object-cover"} />;
}

/** One corner's crop mark, as on a print sheet. */
function CropMark({ at }: { at: "ts" | "te" | "bs" | "be" }) {
  const pos = {
    ts: "start-[3.5%] top-[11%] border-s border-t",
    te: "end-[3.5%] top-[11%] border-e border-t",
    bs: "start-[3.5%] bottom-[3.5%] border-s border-b",
    be: "end-[3.5%] bottom-[3.5%] border-e border-b",
  }[at];
  return <span aria-hidden="true" className={`absolute h-[3.5%] w-[4.5%] border-zinc-900 ${pos}`} />;
}

/** Stand-in stickers for a sheet nobody has filled: the shop's own shapes. */
const DEMO = [
  { Icon: Heart, bg: "#e11d48" },
  { Icon: Star, bg: "#f59e0b" },
  { Icon: Zap, bg: "#2563eb" },
  { Icon: Sparkles, bg: "#a21caf" },
  { Icon: Sound, bg: "#0d9488" },
  { Icon: Gift, bg: "#db2777" },
  { Icon: Cube, bg: "#4f46e5" },
  { Icon: Snowflake, bg: "#0284c7" },
  { Icon: Award, bg: "#ea580c" },
] as const;

/** All the landings of one change fit in this many steps, however many. */
const LANDING_STEPS = 20;

/**
 * Which stickers arrived with the latest change, and in what order, so only
 * those are seen landing: adding one lands one, filling the sheet lands the
 * rest. What was already on the sheet when it was opened stays put.
 */
function useLanding(keys: string[], landAll: boolean): Map<string, number> {
  const [seen, setSeen] = useState(() => ({ keys: landAll ? [] : keys, order: new Map<string, number>() }));
  if (keys.length !== seen.keys.length || keys.some((k, i) => k !== seen.keys[i])) {
    const before = new Set(seen.keys);
    const fresh = keys.filter((k) => !before.has(k));
    const step = Math.min(1, LANDING_STEPS / fresh.length);
    setSeen({ keys, order: new Map(fresh.map((k, i) => [k, i * step])) });
  }
  return seen.order;
}

/** One place taken on the sheet: die-cut, a white border and a hint of lift. */
function Sticker({ landing, demo, children }: { landing?: number; demo?: string; children: React.ReactNode }) {
  // Its own place in the landing, kept from the moment it arrived: the next
  // change to the sheet must not make it land again.
  const [step] = useState(landing);
  return (
    <span
      className={`relative overflow-hidden rounded-[18%] border-[1.5px] border-white bg-white shadow-[0_1px_3px_rgb(0_0_0/0.28)] @min-[18rem]:border-2 ${step === undefined ? "" : "stick"} ${demo ? "grid place-items-center p-[16%] text-white" : ""}`}
      style={{ "--i": step ?? 0, ...(demo ? { background: demo } : {}) } as CSSVars}
    >
      {children}
    </span>
  );
}

/**
 * The sticker sheet as it is printed: the shop's purple header, a dashed trim
 * line, crop marks, and every sticker die-cut in its place. Always paper-white,
 * in dark mode too, because the sheet is.
 *
 * `designs` expands copy by copy into the sheet's grid; the free places stay
 * faintly outlined, so "15 of 30" is something you can see, not just read. Each
 * sticker is seen being stuck on as it is added.
 */
export function SheetPreview({
  size,
  designs,
  remote = false,
  demo = false,
}: {
  size: PieceSize;
  designs: { src: string; copies: number }[];
  /** stored artwork rather than local previews */
  remote?: boolean;
  /** show the idea: a sheet of stand-in stickers */
  demo?: boolean;
}) {
  const { t } = useCatalog();
  const { cols, rows, capacity } = SHEET[size];
  // A sticker is its picture and which copy of it this is, not its place on the
  // sheet: one more of the first design shifts the rest along without redrawing
  // them.
  const cells: { key: string; src: string }[] = [];
  if (demo) for (let i = 0; i < capacity; i++) cells.push({ key: `demo-${i}`, src: "" });
  for (const d of designs)
    for (let i = 0; i < d.copies && cells.length < capacity; i++) cells.push({ key: `${d.src}#${i}`, src: d.src });
  const filled = cells.length;
  const landing = useLanding(
    cells.map((c) => c.key),
    demo,
  );
  // Big enough for the largest cell on screen at 2×, small enough for a sheet
  // of thirty not to pull thirty full-size pictures.
  const cellSizes = size === "large" ? "64px" : "96px";

  return (
    <div
      className="@container relative mx-auto aspect-[0.71] w-full overflow-hidden rounded-[3%] bg-white text-zinc-900 shadow-[0_18px_40px_-18px_rgb(0_0_0/0.45),0_2px_6px_-2px_rgb(0_0_0/0.2)]"
      role="img"
      aria-label={`${t(SHEET[size].labelKey)}: ${filled}/${capacity}`}
    >
      {/* Header — brand at the reading side, "stickers on demand" opposite,
          exactly as the shop prints it. */}
      <div className="absolute inset-x-0 top-0 flex h-[8.5%] items-center justify-between bg-[linear-gradient(90deg,#7e22ce,#c026d3)] px-[5%] text-white">
        <span className="text-[5.4cqw] font-black leading-none">{t("brand.name")}</span>
        <span className="text-[4.2cqw] font-bold leading-none">{t("special.sheetHeader")}</span>
      </div>
      <span aria-hidden="true" className="absolute inset-[1.5%] rounded-[2%] border border-dashed border-zinc-300" />
      <CropMark at="ts" />
      <CropMark at="te" />
      <CropMark at="bs" />
      <CropMark at="be" />

      <div
        className="absolute inset-x-[7%] bottom-[7%] top-[14%] grid"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          gap: size === "large" ? "2.2%" : "3%",
        }}
      >
        {cells.map(({ key, src }, i) => {
          if (src) {
            return (
              <Sticker key={key} landing={landing.get(key)}>
                <Art src={src} remote={remote} sizes={cellSizes} className="object-cover" />
              </Sticker>
            );
          }
          const { Icon, bg } = DEMO[(i * 4 + Math.floor(i / cols)) % DEMO.length];
          return (
            <Sticker key={key} landing={landing.get(key)} demo={bg}>
              <Icon className="h-full w-full" />
            </Sticker>
          );
        })}
        {Array.from({ length: capacity - filled }, (_, i) => (
          <span key={`free-${i}`} aria-hidden="true" className="rounded-[18%] border border-dashed border-zinc-300" />
        ))}
      </div>
    </div>
  );
}

/**
 * A sheet small enough to pick from a row of them: the same purple header over
 * up to four of its pictures, or an empty page.
 */
export function SheetThumb({ designs }: { designs: string[] }) {
  return (
    <span aria-hidden="true" className="relative block aspect-[0.71] w-full overflow-hidden rounded-md bg-white shadow-[0_2px_6px_-1px_rgb(0_0_0/0.35)]">
      <span className="absolute inset-x-0 top-0 h-[12%] bg-[linear-gradient(90deg,#7e22ce,#c026d3)]" />
      <span className="absolute inset-x-[10%] bottom-[8%] top-[20%] grid grid-cols-2 grid-rows-2 gap-[8%]">
        {Array.from({ length: 4 }, (_, i) => designs[i] ?? "").map((src, i) =>
          src ? (
            <span key={src} className="relative overflow-hidden rounded-[18%] shadow-[0_0_2px_rgb(0_0_0/0.3)]">
              <Art src={src} sizes="24px" />
            </span>
          ) : (
            <span key={`free-${i}`} className="rounded-[18%] border border-dashed border-zinc-300" />
          ),
        )}
      </span>
    </span>
  );
}

/** A sticker off its sheet: the artwork inside its white cut border. */
export function StickerPiece({ src, remote, sizes = "120px" }: { src: string; remote?: boolean; sizes?: string }) {
  return (
    <span className="relative block aspect-square w-full rounded-[20%] bg-white p-[5%] shadow-[0_8px_18px_-8px_rgb(0_0_0/0.5)]">
      <span className="relative block h-full w-full overflow-hidden rounded-[17%] bg-zinc-100">
        <Art src={src} remote={remote} sizes={sizes} />
      </span>
    </span>
  );
}

/** A round pin with a metal rim and the gloss of a laminated face. Small is drawn small. */
export function BroochPiece({ src, size, remote }: { src: string; size: PieceSize; remote?: boolean }) {
  return (
    <span
      className={`relative block aspect-square w-full rounded-full bg-gradient-to-b from-zinc-200 to-zinc-400 p-[4%] shadow-[0_8px_18px_-8px_rgb(0_0_0/0.5)] transition-transform duration-300 motion-reduce:transition-none dark:from-zinc-500 dark:to-zinc-700 ${
        size === "small" ? "scale-[0.68]" : ""
      }`}
    >
      <span className="relative block h-full w-full overflow-hidden rounded-full bg-surface-2">
        <Art src={src} remote={remote} sizes="120px" />
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full"
          style={{ background: "radial-gradient(70% 45% at 50% 6%, rgb(255 255 255 / 0.55), transparent 70%)" }}
        />
      </span>
    </span>
  );
}

/** A medal: a split ring, a link, and the plate. */
export function MedalPiece({ src, remote }: { src: string; remote?: boolean }) {
  return (
    <span className="relative flex w-full flex-col items-center">
      <span
        aria-hidden="true"
        className="block w-[34%] rounded-full border-[3px] border-zinc-400 dark:border-zinc-500"
        style={{ aspectRatio: "1" }}
      />
      <span aria-hidden="true" className="-mt-px block h-[0.45rem] w-[3px] rounded-full bg-zinc-400 dark:bg-zinc-500" />
      <span className="relative block aspect-square w-[86%] overflow-hidden rounded-[16%] border-[3px] border-white bg-surface-2 shadow-[0_8px_18px_-8px_rgb(0_0_0/0.5)] dark:border-zinc-200">
        <Art src={src} remote={remote} sizes="120px" />
      </span>
    </span>
  );
}

/** A portrait print with its white margin, hung. */
export function PosterPiece({ src, remote }: { src: string; remote?: boolean }) {
  return (
    <span className="relative block aspect-[3/4] w-full bg-white p-[4%] shadow-[0_12px_24px_-12px_rgb(0_0_0/0.55)]">
      <span className="relative block h-full w-full overflow-hidden bg-zinc-100">
        <Art src={src} remote={remote} sizes="140px" />
      </span>
    </span>
  );
}
