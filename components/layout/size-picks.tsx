"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { RetryImage } from "@/components/ui/retry-image";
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

/** One picked thing: how many large and how many small. */
export function SizeCounts({
  picks,
  onChange,
  max,
  image,
  name,
  prices,
}: {
  picks: Picks;
  onChange: (picks: Picks) => void;
  /** of both sizes together: they are made from one stock */
  max: number;
  /** of a design in a package; a product by itself needs neither */
  image?: string;
  name?: string;
  prices?: Record<PieceSize, string>;
}) {
  const { t } = useCatalog();
  return (
    <div role="group" aria-label={name ?? t("product.sizeEach")} className="flex items-center gap-2.5">
      {image && (
        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-line-2 bg-surface-2">
          <RetryImage src={image} alt="" fill sizes="48px" className="object-cover" />
        </span>
      )}
      <div className="grid min-w-0 flex-1 grid-cols-2 gap-2">
        {SIZES.map((s) => (
          <div key={s} role="group" aria-label={t(`special.brooch.${s}`)}>
            <p className={`mb-1 flex items-baseline justify-between gap-1 px-0.5 text-[11px] font-bold ${picks[s] > 0 ? "text-ink" : "text-ink-3"}`}>
              {t(`special.brooch.${s}`)}
              {prices && <span className="tabular-nums text-ink-3">{prices[s]}</span>}
            </p>
            <QtyStepper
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
    </div>
  );
}
