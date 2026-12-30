"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { SizeToggle } from "@/components/special/builder-parts";
import type { PieceSize } from "@/lib/special";

/** How many of one thing are wanted in each size. A product sold in one size
 *  counts them all as large. */
export type Picks = Record<PieceSize, number>;

export const SIZES = ["large", "small"] as const;
export const NO_PICKS: Picks = { large: 0, small: 0 };

/** The size of everything at once, above the designs. */
export function SizeForAll({
  value,
  onChange,
  prices,
}: {
  /** null = some are large and some small */
  value: PieceSize | null;
  onChange: (size: PieceSize) => void;
  /** what one costs, in words */
  prices: Record<PieceSize, string>;
}) {
  const { t } = useCatalog();
  return (
    <div>
      <p className="mb-2 text-xs font-bold text-ink-2">{t("product.sizeAll")}</p>
      <SizeToggle<PieceSize>
        label={t("product.sizeAll")}
        value={value}
        onChange={onChange}
        options={SIZES.map((s) => ({ id: s, label: t(`product.allSize.${s}`), price: prices[s] }))}
      />
    </div>
  );
}

/** How many large and how many small of one thing: side by side, or one above the
 *  other at the foot of a design's own card. */
export function SizeCounts({
  picks,
  onChange,
  max,
  prices,
  name,
  inCard = false,
}: {
  picks: Picks;
  onChange: (picks: Picks) => void;
  /** of both sizes together: they are made from one stock */
  max: number;
  /** what one costs, in words */
  prices: Record<PieceSize, string>;
  /** of the design; a product by itself needs none */
  name?: string;
  inCard?: boolean;
}) {
  const { t } = useCatalog();
  return (
    <div
      role="group"
      aria-label={name ?? t("product.sizeEach")}
      className={inCard ? "divide-y divide-line-2 border-t border-line-2 bg-surface" : "grid grid-cols-2 gap-2"}
    >
      {SIZES.map((s) => (
        <div key={s} role="group" aria-label={t(`special.brooch.${s}`)} className={inCard ? "px-1 pt-1.5" : ""}>
          <p
            className={`flex items-baseline justify-between gap-1 text-[11px] font-bold ${inCard ? "px-1" : "mb-1 px-0.5"} ${
              picks[s] > 0 ? "text-ink" : "text-ink-2"
            }`}
          >
            {t(`special.brooch.${s}`)}
            <span className="font-semibold tabular-nums text-ink-2">{prices[s]}</span>
          </p>
          <QtyStepper
            bare={inCard}
            fluid
            size="sm"
            min={0}
            value={picks[s]}
            max={max - (picks.large + picks.small - picks[s])}
            onChange={(n) => onChange({ ...picks, [s]: n })}
          />
        </div>
      ))}
    </div>
  );
}
