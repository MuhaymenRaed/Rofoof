"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { PickButton, PieceSizes, PieceTerms } from "@/components/special/builder-parts";
import { DiscPartArt } from "@/components/special/pieces";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { Check, Plus, Search, X } from "@/components/icons";
import {
  DISC_PARTS,
  DISC_PART_KEY,
  hasTwoSizes,
  MAX_COPIES,
  MAX_DESIGNS,
  type DiscPart,
  type PieceSize,
  type SpecialProduct,
} from "@/lib/special";

/** A disc medal being put together: a picture's id for each part, "" until it has one. */
export interface Medal extends Record<DiscPart, string> {
  id: string;
  copies: number;
  size: PieceSize;
}

export const newMedal = (size: PieceSize): Medal => ({
  id: crypto.randomUUID(),
  face: "",
  back: "",
  disc: "",
  copies: 1,
  size,
});

/** Whether anything has been put in it: an untouched one isn't part of the order. */
export const isStarted = (m: Medal) => DISC_PARTS.some((part) => m[part] !== "");

/** The next picture a medal can't be made without. */
export const missingPart = (m: Medal): DiscPart | null => (!m.face ? "face" : !m.back ? "back" : null);

/** Every medal may have three pictures, and a request only so many of them. */
const MAX_MEDALS = Math.floor(MAX_DESIGNS / DISC_PARTS.length);

/**
 * Disc medals, one card each: the front, the back, then the disc for whoever
 * wants a picture on it. Every part is a place of its own, in its own shape and
 * numbered, and the next one to fill is the one that is lit, so there is one
 * thing to do at a time. Another medal is offered once this one can be made.
 */
export function DiscBuilder({
  product,
  medals,
  size,
  onChange,
  onPicture,
  onSizeAll,
  onZoom,
  previewOf,
  filling,
}: {
  product: SpecialProduct;
  medals: Medal[];
  size: PieceSize;
  onChange: (next: Medal[]) => void;
  /** a picture chosen for one part of one medal */
  onPicture: (id: string, part: DiscPart, files: File[]) => void;
  onSizeAll: (s: PieceSize) => void;
  /** show one large */
  onZoom: (index: number) => void;
  previewOf: (id: string) => string;
  /** "medal:part" while its picture is being made ready */
  filling: string | null;
}) {
  const { t } = useCatalog();
  const two = hasTwoSizes(product);
  const busy = filling !== null;
  const set = (id: string, patch: Partial<Medal>) => onChange(medals.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  const next = medals.find((m) => missingPart(m) !== null);

  return (
    <div className="space-y-4">
      <PieceTerms product={product} size={size} onSizeAll={onSizeAll} />
      <p className="text-pretty text-xs font-medium leading-relaxed text-ink-3">{t("special.hint.disc")}</p>

      {medals.map((m, i) => (
        <section key={m.id} aria-label={`${t("special.disc.medal")} ${i + 1}`} className="rounded-2xl border border-line-2 bg-surface-2/40 p-3.5">
          <div className="mb-3 flex h-8 items-center justify-between gap-3">
            <h3 className="text-[13px] font-extrabold text-ink">
              {t("special.disc.medal")} {i + 1}
            </h3>
            {(medals.length > 1 || isStarted(m)) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onChange(medals.length > 1 ? medals.filter((x) => x.id !== m.id) : [newMedal(size)])}
                aria-label={t("cart.remove")}
                className="tap grid h-8 w-8 place-items-center rounded-full text-ink-3 transition hover:bg-red-500/10 hover:text-red-500 disabled:opacity-50"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <ol className="grid grid-cols-3 gap-3 sm:gap-5">
            {DISC_PARTS.map((part, n) => (
              <li key={part}>
                <Place
                  part={part}
                  step={n + 1}
                  src={m[part] ? previewOf(m[part]) : ""}
                  lit={m === next && missingPart(m) === part}
                  filling={filling === `${m.id}:${part}`}
                  disabled={busy}
                  onFiles={(files) => onPicture(m.id, part, files)}
                  onClear={() => set(m.id, { [part]: "" })}
                />
              </li>
            ))}
          </ol>

          {isStarted(m) && (
            <div className="mt-3.5 flex flex-wrap items-center gap-2.5 border-t border-line-2 pt-3.5">
              <QtyStepper value={m.copies} min={1} max={MAX_COPIES} onChange={(copies) => set(m.id, { copies })} />
              {two && (
                <div className="w-32">
                  <PieceSizes kind="disc" size={m.size} onSize={(s) => set(m.id, { size: s })} />
                </div>
              )}
              <button
                type="button"
                onClick={() => onZoom(i)}
                className="tap ms-auto inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold text-[var(--c)] transition hover:bg-[color-mix(in_srgb,var(--c)_10%,transparent)]"
              >
                <Search size={14} />
                {t("special.zoom")}
              </button>
            </div>
          )}
        </section>
      ))}

      {!next && medals.length < MAX_MEDALS && (
        <button
          type="button"
          onClick={() => onChange([...medals, newMedal(size)])}
          className="tap flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[color-mix(in_srgb,var(--c)_45%,transparent)] py-3.5 text-[13px] font-extrabold text-[var(--c)] transition hover:border-[var(--c)]"
        >
          <Plus size={17} />
          {t("special.disc.more")}
        </button>
      )}
    </div>
  );
}

/** One part of a medal: an outline in its shape asking for a picture, then the
 *  picture as it will look there. Pressing it again swaps the picture. */
function Place({
  part,
  step,
  src,
  lit,
  filling,
  disabled,
  onFiles,
  onClear,
}: {
  part: DiscPart;
  step: number;
  src: string;
  /** the next thing to do */
  lit: boolean;
  filling: boolean;
  disabled: boolean;
  onFiles: (files: File[]) => void;
  onClear: () => void;
}) {
  const { t } = useCatalog();
  return (
    <div className="relative">
      <PickButton
        single
        onFiles={onFiles}
        disabled={disabled}
        label={t(`special.disc.add.${part}`)}
        className="tap group block w-full rounded-xl text-center disabled:cursor-default"
      >
        <span className="relative grid aspect-[0.78] w-full place-items-center">
          {src && !filling ? (
            <span key={src} className="grid h-full w-full animate-settle place-items-center">
              <DiscPartArt part={part} src={src} sizes="140px" />
            </span>
          ) : (
            <span
              className={`grid w-full place-items-center border-2 border-dashed transition ${
                part === "disc" ? "aspect-square rounded-full" : "h-full rounded-lg"
              } ${
                lit
                  ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_10%,var(--surface))]"
                  : "border-line bg-surface group-hover:border-[var(--c)]"
              }`}
            >
              {filling ? (
                <span className="h-6 w-6 animate-spin rounded-full border-2 border-line border-t-[var(--c)]" />
              ) : (
                <span
                  className={`grid h-9 w-9 place-items-center rounded-full transition ${
                    lit ? "bg-[var(--c)] text-white" : "bg-surface-3 text-ink-3 group-hover:text-[var(--c)]"
                  }`}
                >
                  <Plus size={18} />
                </span>
              )}
            </span>
          )}
        </span>
        <span className="mt-2.5 flex items-center justify-center gap-1.5 text-[13px] font-extrabold text-ink">
          <span
            className={`grid h-[1.15rem] w-[1.15rem] shrink-0 place-items-center rounded-full text-[10px] font-black tabular-nums ${
              src ? "bg-emerald-600 text-white" : lit ? "bg-[var(--c)] text-white" : "bg-surface-3 text-ink-2"
            }`}
          >
            {src ? <Check size={11} strokeWidth={3} /> : step}
          </span>
          {t(DISC_PART_KEY[part])}
        </span>
        <span className={`mt-0.5 block text-[11px] font-bold ${lit || src ? "text-[var(--c)]" : "text-ink-3"}`}>
          {t(src ? "special.disc.change" : part === "disc" ? "special.disc.optional" : "special.disc.needed")}
        </span>
      </PickButton>
      {/* Only the disc can go back to having none; the others are swapped. */}
      {src && part === "disc" && (
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          aria-label={`${t("cart.remove")}: ${t(DISC_PART_KEY.disc)}`}
          className="tap absolute -end-1 top-0 z-10 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white transition hover:bg-red-500"
        >
          <X size={13} />
        </button>
      )}
    </div>
  );
}
