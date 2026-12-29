"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { AddArea, AddTile, PieceSizes, PieceTerms } from "@/components/special/builder-parts";
import { SpecialPiece } from "@/components/special/pieces";
import type { Placed } from "@/components/special/sheet-builder";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { X } from "@/components/icons";
import { hasTwoSizes, MAX_COPIES, type PieceSize, type SpecialProduct } from "@/lib/special";

export interface Piece extends Placed {
  size: PieceSize;
}

/**
 * Everything that isn't a sheet or a disc medal: each picture is one brooch,
 * medal or poster, drawn as it will arrive, with how many of it. Where there are
 * two sizes the choice on top is for all of them, and any one can differ.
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
  const { t } = useCatalog();
  const { kind } = product;
  const two = hasTwoSizes(product);
  const set = (i: number, patch: Partial<Piece>) => onChange(pieces.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  return (
    <div className="space-y-4">
      <PieceTerms product={product} size={size} onSizeAll={onSizeAll} />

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
                {two && <PieceSizes kind={kind} size={p.size} onSize={(s) => set(i, { size: s })} />}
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
