"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { AddArea, AddTile, SizeToggle } from "@/components/special/builder-parts";
import { SpecialPiece } from "@/components/special/pieces";
import type { Placed } from "@/components/special/sheet-builder";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { X } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import {
  hasTwoSizes,
  KIND_KEY,
  MAX_COPIES,
  piecePrice,
  sizeKey,
  type PieceSize,
  type SpecialProduct,
} from "@/lib/special";

export interface Piece extends Placed {
  size: PieceSize;
}

const SIZES = ["large", "small"] as const;

/**
 * Everything that isn't a sheet: each picture is one brooch, medal, disc or
 * poster, drawn as it will arrive, with how many of it. Where there are two
 * sizes the choice on top is for all of them, and any one can differ.
 */
export function PieceBuilder({
  product,
  pieces,
  size,
  onChange,
  onFiles,
  onSizeAll,
  onZoom,
  previewOf,
  converting,
}: {
  product: SpecialProduct;
  pieces: Piece[];
  size: PieceSize;
  onChange: (next: Piece[]) => void;
  onFiles: (files: File[]) => void;
  onSizeAll: (s: PieceSize) => void;
  /** show one large */
  onZoom: (index: number) => void;
  previewOf: (id: string) => string;
  converting: boolean;
}) {
  const { t, lang } = useCatalog();
  const { kind } = product;
  const two = hasTwoSizes(product);
  const set = (i: number, patch: Partial<Piece>) => onChange(pieces.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <div className="space-y-4">
      {two ? (
        <SizeToggle<PieceSize>
          label={t("special.size")}
          value={size}
          onChange={onSizeAll}
          options={SIZES.map((s) => ({
            id: s,
            label: t(sizeKey(kind, s)),
            price: formatPrice(piecePrice(product, false, s), lang),
          }))}
        />
      ) : (
        <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-bold text-ink-2">
          {t(KIND_KEY[kind])}
          <b className="text-[15px] font-black tabular-nums text-[var(--c)]">{formatPrice(piecePrice(product, false), lang)}</b>
          <span className="text-[11px] font-medium text-ink-3">{t(kind === "poster" ? "special.perImage" : "special.perPiece")}</span>
        </p>
      )}

      {pieces.length === 0 ? (
        <AddArea hint={t("special.hint.piece")} onFiles={onFiles} converting={converting} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {pieces.map((p, i) => (
            <div key={p.art} className="relative flex flex-col rounded-2xl border border-line-2 bg-surface-2/40 p-3">
              <button
                type="button"
                onClick={() => onChange(pieces.filter((_, j) => j !== i))}
                aria-label={t("cart.remove")}
                className="tap absolute end-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white transition hover:bg-red-500"
              >
                <X size={14} />
              </button>
              <button
                type="button"
                onClick={() => onZoom(i)}
                aria-label={t("special.zoom")}
                className="tap mx-auto block w-full max-w-[7.25rem] sm:max-w-[8.5rem]"
              >
                <SpecialPiece kind={kind} src={previewOf(p.art)} size={two ? p.size : "large"} sizes="136px" />
              </button>
              {/* At the foot of the card, so a row of different sizes lines up. */}
              <div className="mt-auto space-y-2 pt-3">
                {two && (
                  <div role="radiogroup" aria-label={t("special.size")} className="grid grid-cols-2 rounded-xl bg-surface-3 p-0.5">
                    {SIZES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        role="radio"
                        aria-checked={p.size === s}
                        onClick={() => set(i, { size: s })}
                        className={`tap rounded-[0.6rem] py-1.5 text-xs font-bold transition ${
                          p.size === s ? "bg-surface text-[var(--c)] shadow-sm" : "text-ink-3"
                        }`}
                      >
                        {t(sizeKey(kind, s))}
                      </button>
                    ))}
                  </div>
                )}
                <QtyStepper fluid size="sm" value={p.copies} min={1} max={MAX_COPIES} onChange={(copies) => set(i, { copies })} />
              </div>
            </div>
          ))}
          <AddTile onFiles={onFiles} converting={converting} className="min-h-40" />
        </div>
      )}
    </div>
  );
}
