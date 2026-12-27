"use client";

import Link from "next/link";
import { useCatalog } from "@/components/providers/store-provider";
import { Sparkles, Plus } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { KIND_KEY, lowestSpecialPrice, SPECIAL_KINDS } from "@/lib/special";

type CSSVars = React.CSSProperties & Record<string, string>;

/**
 * The first card of the store grid — the way into /special, where a customer
 * orders something made from their own pictures. Mirrors ProductCard's shape so
 * the grid stays uniform, but wears the distinct custom-order colour.
 */
export function CustomOrderCard() {
  const { t, lang, specialProducts } = useCatalog();
  const style: CSSVars = { "--c": CUSTOM_ORDER_COLOR };
  const lowest = specialProducts.length > 0 ? Math.min(...specialProducts.map(lowestSpecialPrice)) : 0;
  const kinds = SPECIAL_KINDS.filter((k) => specialProducts.some((p) => p.kind === k));

  return (
    <Link
      href="/special"
      // Anchor for the guided tour's custom-order step (see lib/tour/steps.ts).
      // It sits on the link itself rather than a wrapper: the tour measures
      // this element to draw its spotlight, and a `display: contents` wrapper
      // has no box to measure.
      id="tour-custom-order"
      style={style}
      // Same lift as a ProductCard, from the one motion definition, so the two
      // kinds of tile in a catalogue row behave identically under the pointer.
      className="tap-soft group lift relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border-2 border-dashed text-start hover:shadow-[0_10px_30px_-12px_color-mix(in_srgb,var(--c)_55%,transparent)]"
      aria-label={t("custom.title")}
    >
      <span
        className="pointer-events-none absolute inset-0"
        style={{ background: "color-mix(in srgb, var(--c) 7%, var(--surface))" }}
      />
      <span className="absolute inset-0 rounded-[var(--radius-card)]" style={{ borderColor: "var(--c)" }} />

      {/* Visual area — same aspect as product images */}
      <span className="relative grid aspect-square w-full place-items-center">
        <span
          className="-mt-6 grid h-16 w-16 place-items-center rounded-2xl text-white shadow-lg transition group-hover:scale-110"
          style={{ background: "var(--c)" }}
        >
          <Sparkles size={30} />
        </span>
        <span className="absolute inset-x-2 bottom-2.5 flex flex-wrap justify-center gap-1">
          {kinds.map((k) => (
            <span
              key={k}
              className="rounded-full border bg-surface px-2 py-0.5 text-[10px] font-bold text-ink-2 shadow-sm"
              style={{ borderColor: "color-mix(in srgb, var(--c) 30%, transparent)" }}
            >
              {t(KIND_KEY[k])}
            </span>
          ))}
        </span>
      </span>

      {/* Body — same padding rhythm as ProductCard */}
      <span className="relative flex flex-1 flex-col p-3">
        <span className="line-clamp-1 text-[13px] font-bold text-ink">{t("custom.title")}</span>
        <span className="mt-0.5 line-clamp-1 text-[11px] text-ink-3">{t("custom.cardHint")}</span>
        <span className="mt-auto flex items-center justify-between pt-3">
          <span className="text-sm font-extrabold" style={{ color: "var(--c)" }}>
            {lowest > 0 && (
              <>
                <span className="me-1 text-[10px] font-semibold text-ink-3">
                  {t("product.from")}
                </span>
                {formatPrice(lowest, lang)}
              </>
            )}
          </span>
          <span
            className="grid h-9 w-9 place-items-center rounded-lg text-white transition"
            style={{ background: "var(--c)" }}
          >
            <Plus size={16} />
          </span>
        </span>
      </span>
    </Link>
  );
}
