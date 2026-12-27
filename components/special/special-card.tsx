"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { KindMark } from "@/components/special/kind-mark";
import { SheetPreview } from "@/components/special/pieces";
import { Pencil } from "@/components/dashboard/dash-icons";
import { Photo, Plus } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { KIND_KEY, lowestSpecialPrice, type SpecialProduct } from "@/lib/special";

type CSSVars = React.CSSProperties & Record<string, string>;

/**
 * One special product in the grid. Same size and rhythm as a ProductCard so the
 * two shelves feel like one shop, in the custom-order colour so a customer knows
 * this one is made from their own pictures. Opens the product's order window.
 */
export function SpecialCard({
  product,
  onOpen,
  onEdit,
  priority = false,
}: {
  product: SpecialProduct;
  onOpen: (p: SpecialProduct) => void;
  /** admins only: the pencil */
  onEdit?: (p: SpecialProduct) => void;
  priority?: boolean;
}) {
  const { t, lang } = useCatalog();
  const name = lang === "ar" ? product.nameAr : product.nameEn || product.nameAr;
  const about = lang === "ar" ? product.descriptionAr : product.descriptionEn || product.descriptionAr;
  const cover = product.samples[0];
  const unit =
    product.kind === "sticker" && !product.legacy
      ? t("special.perSheet")
      : t(product.kind === "poster" ? "special.perImage" : "special.perPiece");
  const lowest = lowestSpecialPrice(product);
  const ranged = product.kind === "sticker" && !product.legacy && product.priceSmall !== null && product.priceSmall !== product.price;

  return (
    <article
      style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
      className="group lift relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border-2 border-[color-mix(in_srgb,var(--c)_35%,transparent)] bg-surface hover:border-[var(--c)] hover:shadow-[0_10px_30px_-12px_color-mix(in_srgb,var(--c)_55%,transparent)]"
    >
      <button
        type="button"
        onClick={() => onOpen(product)}
        aria-label={name}
        className="tap tap-soft flex flex-1 flex-col text-start"
      >
        <span className="relative block aspect-square w-full overflow-hidden bg-[color-mix(in_srgb,var(--c)_8%,var(--surface))]">
          {cover ? (
            <RetryImage
              src={cover}
              alt={name}
              fill
              priority={priority}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 240px"
              className="object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : product.kind === "sticker" ? (
            <span className="absolute inset-x-[24%] top-[12%] rotate-3">
              <SheetPreview size="large" designs={[]} />
            </span>
          ) : (
            <span className="absolute inset-0 grid scale-[1.8] place-items-center">
              <KindMark kind={product.kind} size={18} />
            </span>
          )}
          <span className="absolute start-2.5 top-2.5 rounded-full bg-[var(--c)] px-2.5 py-1 text-[10px] font-black text-white shadow-sm">
            {t(KIND_KEY[product.kind])}
          </span>
          {product.samples.length > 1 && (
            <span className="absolute bottom-2.5 end-2.5 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-1 text-[10px] font-bold text-white">
              <Photo size={11} />
              {product.samples.length}
            </span>
          )}
        </span>

        <span className="flex flex-1 flex-col p-3">
          <span className="line-clamp-2 text-[13px] font-bold leading-snug text-ink">{name}</span>
          {about && <span className="mt-0.5 line-clamp-1 text-[11px] text-ink-3">{about}</span>}
          <span className="mt-auto flex items-end justify-between gap-2 pt-3">
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold tabular-nums text-[var(--c)]">
                {ranged && <span className="me-1 text-[10px] font-semibold text-ink-3">{t("product.from")}</span>}
                {formatPrice(lowest, lang)}
              </span>
              <span className="block text-[10px] font-semibold text-ink-3">{unit}</span>
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--c)] text-white transition group-hover:scale-105">
              <Plus size={16} />
            </span>
          </span>
        </span>
      </button>

      {onEdit && (
        <button
          type="button"
          onClick={() => onEdit(product)}
          aria-label={t("dash.special.edit")}
          className="tap absolute end-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-full bg-surface/95 text-ink-2 shadow-sm transition hover:text-[var(--c)]"
        >
          <Pencil size={14} />
        </button>
      )}
    </article>
  );
}
