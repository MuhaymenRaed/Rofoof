"use client";

import Image from "next/image";
import { useState } from "react";
import { RetryImage } from "@/components/ui/retry-image";
import { Award, Cube, Gift, Heart, Snowflake, Sound, Sparkles, Star, Zap } from "@/components/icons";
import { DISC_PART_KEY, SHEET, type DiscPart, type PieceSize, type SpecialKind } from "@/lib/special";
import { useCatalog } from "@/components/providers/store-provider";

type CSSVars = React.CSSProperties & Record<string, string | number>;

/**
 * What a special order looks like when it arrives, drawn from the customer's
 * own pictures: the printed sticker sheet, a brooch, a key-ring medal, a disc
 * medal, a poster. Each is drawn after the shop's own photos of the real thing.
 * Used in the order window (blob previews, before anything is uploaded) and on
 * placed orders (the stored artwork), so the shop makes what the customer saw.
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

/** The back of a brooch, as it lies beside the front in the shop's photos. */
function PinBack() {
  const post = "absolute top-1/2 aspect-square w-[14%] -translate-y-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#f4f4f5,#6b6b73)]";
  return (
    <span aria-hidden="true" className="absolute start-0 top-0 aspect-square w-[62%] rounded-full bg-[linear-gradient(150deg,#ffffff,#d4d4d8_55%,#8f8f98)] shadow-[0_3px_8px_-3px_rgb(0_0_0/0.5)]">
      <span className="absolute inset-[7%] rounded-full bg-[linear-gradient(150deg,#74747c,#c9c9cf)]" />
      <span className="absolute inset-[15%] rounded-full bg-[linear-gradient(160deg,#fafafa,#d9d9de_60%,#bdbdc5)]" />
      <span className="absolute inset-x-[24%] top-1/2 h-[3%] -translate-y-1/2 rounded-full bg-[linear-gradient(#ffffff,#77777f)]" />
      <span className={`${post} start-[18%]`} />
      <span className={`${post} end-[18%]`} />
    </span>
  );
}

/** Light on the film over a brooch: the picture bends away at the edge, which
 *  darkens it, the far edge catches a thin ring of light, and the top shines. */
const DOME = [
  "radial-gradient(closest-side, transparent 85%, rgb(255 255 255 / 0.34) 92%, transparent 97%)",
  "radial-gradient(48% 30% at 33% 16%, rgb(255 255 255 / 0.5), transparent 72%)",
  "radial-gradient(closest-side, transparent 62%, rgb(0 0 0 / 0.1) 82%, rgb(0 0 0 / 0.38) 100%)",
  "linear-gradient(to bottom, transparent 58%, rgb(0 0 0 / 0.16))",
].join(",");

interface PieceArt {
  src: string;
  /** stored artwork rather than a local preview */
  remote?: boolean;
  sizes?: string;
}

/** A brooch: the picture runs right over a domed edge, with no rim around it, and
 *  the silver back shows behind. */
function BroochPiece({ src, remote, sizes = "120px" }: PieceArt) {
  return (
    <span className="relative block aspect-square w-full">
      <PinBack />
      <span className="absolute bottom-0 end-0 block aspect-square w-[84%] overflow-hidden rounded-full bg-zinc-200 shadow-[0_10px_18px_-8px_rgb(0_0_0/0.6),0_2px_4px_-1px_rgb(0_0_0/0.35)]">
        <Art src={src} remote={remote} sizes={sizes} />
        <span aria-hidden="true" className="absolute inset-0 rounded-full" style={{ background: DOME }} />
      </span>
    </span>
  );
}

/** The steel ring and the links it hangs from. */
function KeyRing() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 58" fill="none" className="relative z-10 block w-[36%]">
      <circle cx="24" cy="20" r="17" stroke="#8d8d96" strokeWidth="4.4" />
      <circle cx="24" cy="20" r="17" stroke="#e8e8ec" strokeWidth="1.8" />
      <ellipse cx="24" cy="41" rx="3.6" ry="5.6" stroke="#8d8d96" strokeWidth="2.6" />
      <ellipse cx="24" cy="50.5" rx="2.4" ry="5.6" stroke="#a5a5ad" strokeWidth="2.4" />
    </svg>
  );
}

/**
 * A medal: clear acrylic cut around the picture with a white edge, on a key ring.
 * The edge follows the picture itself, so one without a background comes out as
 * the character's own outline, the way the shop cuts them.
 */
function MedalPiece({ src, remote, sizes = "120px" }: PieceArt) {
  return (
    <span className="@container relative flex w-full flex-col items-center">
      <KeyRing />
      <span
        className="relative -mt-[3%] block aspect-square w-[88%]"
        style={{
          filter:
            "drop-shadow(2cqw 0 0 #fff) drop-shadow(-2cqw 0 0 #fff) drop-shadow(0 2cqw 0 #fff) drop-shadow(0 -2cqw 0 #fff) drop-shadow(0 4cqw 4cqw rgb(0 0 0 / 0.38))",
        }}
      >
        <Art src={src} remote={remote} sizes={sizes} className="object-contain" />
      </span>
    </span>
  );
}

/** One side of a disc medal's case: a game's in miniature, with black edges, its
 *  spine down one of them, and the picture behind a glossy film. */
function DiscCase({ src, remote, sizes = "120px", back = false }: PieceArt & { back?: boolean }) {
  return (
    <span
      className={`relative block aspect-[0.78] w-full rounded-[5%] border-zinc-700 bg-zinc-950 p-[3%] shadow-[0_12px_20px_-10px_rgb(0_0_0/0.7),0_2px_5px_-1px_rgb(0_0_0/0.4)] ${
        back ? "border-s-[3px]" : "border-e-[3px]"
      }`}
    >
      <span className="relative block h-full w-full overflow-hidden rounded-[3%] bg-zinc-800">
        <Art src={src} remote={remote} sizes={sizes} />
        <span
          aria-hidden="true"
          className="absolute inset-0"
          style={{ background: "linear-gradient(118deg, rgb(255 255 255 / 0.3), rgb(255 255 255 / 0.05) 30%, transparent 31%)" }}
        />
      </span>
    </span>
  );
}

/** Light turning on a disc, as it does on the real one. */
const DISC_LIGHT =
  "conic-gradient(from 20deg, transparent 6%, rgb(255 255 255 / 0.42) 11%, transparent 17%, transparent 55%, rgb(255 255 255 / 0.3) 61%, transparent 68%)";
/** The hole through the middle of it. */
const DISC_HOLE = "radial-gradient(closest-side, transparent 12.5%, #000 13.5%)";

/** The disc: the picture right to its edge, around a clear hub. */
function DiscFace({ src, remote, sizes = "120px" }: PieceArt) {
  return (
    <span className="block w-full drop-shadow-[0_8px_10px_rgb(0_0_0/0.35)]">
      <span
        className="relative block aspect-square w-full overflow-hidden rounded-full bg-zinc-300"
        style={{ maskImage: DISC_HOLE, WebkitMaskImage: DISC_HOLE }}
      >
        <Art src={src} remote={remote} sizes={sizes} />
        <span aria-hidden="true" className="absolute inset-0 rounded-full" style={{ background: DISC_LIGHT }} />
        <span aria-hidden="true" className="absolute inset-0 m-auto h-[27%] w-[27%] rounded-full border border-white/70 bg-white/55" />
      </span>
    </span>
  );
}

/** A picture in its place on a disc medal. */
export function DiscPartArt({ part, ...art }: PieceArt & { part: DiscPart }) {
  return part === "disc" ? <DiscFace {...art} /> : <DiscCase {...art} back={part === "back"} />;
}

/** The front of a disc medal, hanging from its key ring. */
function DiscPiece(art: PieceArt) {
  return (
    <span className="relative flex w-full flex-col items-center">
      <KeyRing />
      <span className="relative -mt-[3%] block w-[78%]">
        <DiscCase {...art} />
      </span>
    </span>
  );
}

/** A whole disc medal, large: its front on the ring, the back beside it, and the
 *  disc if it has a picture of its own, each with its name. */
export function DiscMedal({ pictures, sizes }: { pictures: Partial<Record<DiscPart, string>>; sizes: string }) {
  const { t } = useCatalog();
  const { face, back, disc } = pictures;
  const named = (part: DiscPart, drawing: React.ReactNode, className = "") => (
    <figure className={`flex flex-col items-center gap-3 ${className}`}>
      {drawing}
      <figcaption className="rounded-full bg-black/55 px-3 py-1 text-[11px] font-bold leading-none text-white">{t(DISC_PART_KEY[part])}</figcaption>
    </figure>
  );
  return (
    <div className="flex flex-wrap items-end justify-center gap-x-[6%] gap-y-5">
      {face && named("face", <DiscPiece src={face} sizes={sizes} />, "w-[47%]")}
      {back && named("back", <span className="block w-[78%]"><DiscCase back src={back} sizes={sizes} /></span>, "w-[47%]")}
      {disc && named("disc", <DiscFace src={disc} sizes={sizes} />, "w-[42%]")}
    </div>
  );
}

/** A portrait print with its white margin, hung. */
function PosterPiece({ src, remote, sizes = "140px" }: PieceArt) {
  return (
    <span className="relative block aspect-[3/4] w-full bg-white p-[4%] shadow-[0_12px_24px_-12px_rgb(0_0_0/0.55)]">
      <span className="relative block h-full w-full overflow-hidden bg-zinc-100">
        <Art src={src} remote={remote} sizes={sizes} />
      </span>
    </span>
  );
}

/** Something only the shop knows the shape of: the whole picture, uncut. */
function OtherPiece({ src, remote, sizes = "120px" }: PieceArt) {
  return (
    <span className="relative block aspect-square w-full overflow-hidden rounded-[8%] border-2 border-white bg-white shadow-[0_10px_20px_-10px_rgb(0_0_0/0.5)]">
      <Art src={src} remote={remote} sizes={sizes} className="object-contain" />
    </span>
  );
}

const PIECE: Record<SpecialKind, (art: PieceArt) => React.ReactNode> = {
  brooch: BroochPiece,
  medal: MedalPiece,
  disc: DiscPiece,
  poster: PosterPiece,
  other: OtherPiece,
  // Never asked for: stickers come as a sheet, SheetPreview.
  sticker: OtherPiece,
};

/** One piece of any kind but stickers. The small one is drawn smaller, so the
 *  two sizes can be told apart at a glance. */
export function SpecialPiece({
  kind,
  size = "large",
  ...art
}: PieceArt & { kind: SpecialKind; size?: PieceSize }) {
  const Piece = PIECE[kind];
  return (
    <span
      className={`block w-full transition-transform duration-300 motion-reduce:transition-none ${size === "small" ? "scale-[0.7]" : ""}`}
    >
      <Piece {...art} />
    </span>
  );
}
