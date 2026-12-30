"use client";

import { useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { DeleteQuestion } from "@/components/dashboard/delete-question";
import { Pencil } from "@/components/dashboard/dash-icons";
import { RetryImage } from "@/components/ui/retry-image";
import { SheetPreview, SpecialPiece } from "@/components/special/pieces";
import { Plus, Trash } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { KIND_KEY, priceRange, type SpecialProduct } from "@/lib/special";

type CSSVars = React.CSSProperties & Record<string, string>;

const ADMIN_BUTTON =
  "tap grid h-9 w-9 place-items-center rounded-full bg-surface/95 text-ink-2 shadow-sm transition";

/**
 * One special product in the grid: its picture, its name and what it starts at.
 * In the custom-order colour, so a customer knows this one is made from their own
 * pictures. Opens the product's order window. Without a picture of its own it
 * shows the thing itself, drawn as the order window draws it.
 */
export function SpecialCard({
  product,
  onOpen,
  onEdit,
  onDelete,
  wide = false,
  priority = false,
}: {
  product: SpecialProduct;
  onOpen: (p: SpecialProduct) => void;
  /** admins only: the pencil */
  onEdit?: (p: SpecialProduct) => void;
  /** admins only: the bin, once its question is answered */
  onDelete?: (p: SpecialProduct) => void;
  /** alone on its row of a phone's two columns: takes both, and lies on its side */
  wide?: boolean;
  priority?: boolean;
}) {
  const { t, lang } = useCatalog();
  const [asking, setAsking] = useState(false);
  const name = lang === "ar" ? product.nameAr : product.nameEn || product.nameAr;
  const about = lang === "ar" ? product.descriptionAr : product.descriptionEn || product.descriptionAr;
  const cover = product.samples[0];
  const unit = t(
    product.kind === "sticker" ? "special.perSheet" : product.kind === "poster" ? "special.perImage" : "special.perPiece",
  );
  const { from, ranged } = priceRange(product);

  return (
    <article
      // The tour stops at the first one (lib/tour/steps.ts).
      data-tour="special-card"
      style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
      className={`group lift relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border-2 border-[color-mix(in_srgb,var(--c)_35%,transparent)] bg-surface hover:border-[var(--c)] hover:shadow-[0_10px_30px_-12px_color-mix(in_srgb,var(--c)_55%,transparent)] ${
        wide ? "max-sm:col-span-2" : ""
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(product)}
        aria-label={name}
        className={`tap tap-soft flex flex-1 flex-col text-start ${wide ? "max-sm:flex-row" : ""}`}
      >
        <span
          className={`relative block aspect-square w-full shrink-0 overflow-hidden bg-[color-mix(in_srgb,var(--c)_8%,var(--surface))] ${
            wide ? "max-sm:w-[45%]" : ""
          }`}
        >
          {cover ? (
            <RetryImage
              src={cover}
              alt={name}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <span className="absolute inset-0 grid place-items-center pt-[8%] transition-transform duration-500 group-hover:scale-105">
              <span className={product.kind === "sticker" ? "w-[50%]" : "w-[56%]"}>
                {product.kind === "sticker" ? (
                  <SheetPreview size="large" designs={[]} demo />
                ) : (
                  <SpecialPiece kind={product.kind} src="/logo.png" sizes="160px" />
                )}
              </span>
            </span>
          )}
          <span className="absolute start-2.5 top-2.5 rounded-full bg-[var(--c)] px-2.5 py-1 text-[10px] font-black text-white shadow-sm">
            {t(KIND_KEY[product.kind])}
          </span>
        </span>

        <span className="flex min-w-0 flex-1 flex-col p-3">
          <span className="line-clamp-2 text-[13px] font-bold leading-snug text-ink">{name}</span>
          {about && <span className={`mt-0.5 line-clamp-1 text-[11px] text-ink-3 ${wide ? "max-sm:line-clamp-4 max-sm:leading-relaxed" : ""}`}>{about}</span>}
          <span className="mt-auto flex items-end justify-between gap-2 pt-3">
            <span className="min-w-0">
              <span className="flex flex-wrap items-baseline gap-x-1.5 whitespace-nowrap leading-tight">
                {ranged && <span className="text-[10px] font-semibold text-ink-3">{t("product.from")}</span>}
                <span className="text-sm font-extrabold tabular-nums text-[var(--c)]">{formatPrice(from, lang)}</span>
              </span>
              <span className="block text-[10px] font-semibold text-ink-3">{unit}</span>
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--c)] text-white transition group-hover:scale-105">
              <Plus size={16} />
            </span>
          </span>
        </span>
      </button>

      {(onEdit || onDelete) && (
        <span className={`absolute end-2 top-2 flex flex-col gap-1.5 ${wide ? "max-sm:end-[calc(55%+0.5rem)]" : ""}`}>
          {onEdit && (
            <button type="button" onClick={() => onEdit(product)} aria-label={`${t("dash.special.edit")}: ${name}`} className={`${ADMIN_BUTTON} hover:text-[var(--c)]`}>
              <Pencil size={15} />
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={() => setAsking(true)}
              aria-label={`${t("dash.special.delete")}: ${name}`}
              className={`${ADMIN_BUTTON} hover:text-red-500`}
            >
              <Trash size={15} />
            </button>
          )}
        </span>
      )}
      {asking && onDelete && (
        <DeleteQuestion
          question={t("dash.special.deleteAsk").replace("{name}", name)}
          onYes={() => onDelete(product)}
          onNo={() => setAsking(false)}
          className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-surface/95 p-3 text-center"
        />
      )}
    </article>
  );
}
