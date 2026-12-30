"use client";

import { useCatalog, useStoreActions } from "@/components/providers/store-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { ExpandableNote } from "@/components/ui/expandable-note";
import { CUSTOM_TYPE_ICON, Droplet, Tag, Trash } from "@/components/icons";
import { deviceLabel } from "@/lib/disc-devices";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR, MANUAL_ORDER_COLOR } from "@/lib/products";
import { KIND_KEY, specialLineSummary, specialLineTotal, type SpecialCartLine } from "@/lib/special";

/** A special order in the basket: what is being made, how many, and its price. */
export function SpecialCartRow({ line }: { line: SpecialCartLine }) {
  const { t, lang, getSpecial } = useCatalog();
  const { removeSpecialOrder } = useStoreActions();
  const product = getSpecial(line.specialId);
  const Icon = CUSTOM_TYPE_ICON[line.kind];
  const { disc } = line;
  const pictures = line.sheets
    ? new Set(line.sheets.flatMap((s) => s.designs.map((d) => d.url))).size
    : (disc?.pictures ?? line.designs ?? []).length;
  const priced = line.manualTotal != null;

  return (
    <div
      className="flex gap-3 rounded-2xl border p-3"
      style={{
        borderColor: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 40%, transparent)`,
        background: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 6%, var(--surface))`,
      }}
    >
      <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-surface-2">
        {line.cover ? (
          <RetryImage src={line.cover} alt="" fill sizes="64px" className="object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center" style={{ color: CUSTOM_ORDER_COLOR }}>
            <Icon size={26} />
          </span>
        )}
        {pictures > 1 && (
          <span dir="ltr" className="absolute inset-x-0 bottom-0 bg-black/60 py-0.5 text-center text-[9px] font-bold text-white">
            +{pictures - 1}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            {/* A disc goes by the game's name: two of them are told apart by it. */}
            <h3 className={`${disc ? "line-clamp-2" : "line-clamp-1"} text-[13px] font-bold text-ink`}>
              {disc ? <bdi>{disc.title}</bdi> : lang === "ar" ? line.nameAr : line.nameEn || line.nameAr}
            </h3>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold" style={{ color: CUSTOM_ORDER_COLOR }}>
                <Icon size={11} />
                {t(KIND_KEY[line.kind])}
              </span>
              {disc && <bdi className="text-[10px] font-semibold text-ink-2">{deviceLabel(disc.device, t)}</bdi>}
              <span className="text-[10px] font-semibold text-ink-3">{specialLineSummary(line, t, product)}</span>
              {line.waterproof && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-sky-500/12 px-1.5 py-0.5 text-[9px] font-bold text-sky-600">
                  <Droplet size={9} /> {t("badge.waterproof")}
                </span>
              )}
              {priced && (
                <span
                  className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9px] font-bold text-white"
                  style={{ background: MANUAL_ORDER_COLOR }}
                >
                  <Tag size={9} /> {t("custom.manualPriceApplied")}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => removeSpecialOrder(line.id)}
            aria-label={t("cart.remove")}
            className="tap shrink-0 text-ink-3 transition hover:text-brand"
          >
            <Trash size={16} />
          </button>
        </div>
        {line.note && <ExpandableNote text={line.note} className="mt-1.5 text-[10px] text-ink-3" />}
        <div className="mt-auto flex items-center justify-end pt-2">
          <span className="text-sm font-extrabold tabular-nums" style={{ color: priced ? MANUAL_ORDER_COLOR : CUSTOM_ORDER_COLOR }}>
            {formatPrice(specialLineTotal(line, product), lang)}
          </span>
        </div>
      </div>
    </div>
  );
}
