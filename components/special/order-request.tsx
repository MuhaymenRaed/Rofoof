"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { ExpandableNote } from "@/components/ui/expandable-note";
import { DiscCard } from "@/components/special/disc-card";
import { KindMark } from "@/components/special/kind-mark";
import { SheetToggle } from "@/components/special/sheet-toggle";
import { Droplet } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR, type OrderItem } from "@/lib/products";
import { designMark, requestCount, requestLineLabel, requestSummary, type SpecialRequest } from "@/lib/special";

type CSSVars = React.CSSProperties & Record<string, string>;

/** What a special request is, how much of it, and its price. */
export function RequestHeader({
  request,
  number,
  brief = false,
}: {
  request: SpecialRequest<OrderItem>;
  /** which of the order's special requests this is, when there are several */
  number?: number;
  /** a disc's name is written right below, so it isn't said here */
  brief?: boolean;
}) {
  const { t, lang } = useCatalog();
  return (
    <div
      style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
      className="flex items-center gap-3 bg-[color-mix(in_srgb,var(--c)_9%,var(--surface))] p-3.5"
    >
      <KindMark kind={request.kind} />
      <div className="min-w-0 flex-1">
        <h3 className="line-clamp-2 text-[13px] font-extrabold leading-snug text-ink">
          {lang === "ar" ? request.nameAr : request.nameEn || request.nameAr}
        </h3>
        <p className="mt-0.5 text-[11px] font-semibold leading-relaxed text-ink-3">
          <b className="text-[var(--c)]">
            {t("special.badge")}
            {number !== undefined && ` ${number}`}
          </b>{" "}
          {(brief ? requestCount : requestSummary)(request, t)}
        </p>
        {request.waterproof && (
          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-sky-600">
            <Droplet size={11} /> {t("badge.waterproof")}
          </p>
        )}
      </div>
      <span className="shrink-0 text-sm font-black tabular-nums text-[var(--c)]">{formatPrice(request.total, lang)}</span>
    </div>
  );
}

/**
 * One special request on the customer's order card: a box of its own, however
 * many lines it was stored as, with a row for each sheet (or brooch size) and the
 * pictures that go on it.
 */
export function OrderRequest({
  request,
  code,
  number,
  onOpenImage,
}: {
  request: SpecialRequest<OrderItem>;
  /** the order's */
  code: string;
  number?: number;
  onOpenImage: (url: string) => void;
}) {
  const { t, lang } = useCatalog();
  const several = request.lines.length > 1;
  return (
    <section
      style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
      className="overflow-hidden rounded-2xl border border-[color-mix(in_srgb,var(--c)_40%,transparent)]"
    >
      <RequestHeader request={request} number={number} brief />
      <ul className="divide-y divide-line-2 border-t border-line-2">
        {request.lines.map(({ item, spec }, i) => (
          <li key={i} className="p-3.5">
            {(several || spec.kind === "sticker") && (
              <p className="mb-2 flex items-baseline justify-between gap-3 text-[12px] font-bold text-ink">
                {requestLineLabel(spec, t)}
                {several && <span className="shrink-0 tabular-nums text-ink-2">{formatPrice(item.lineTotal, lang)}</span>}
              </p>
            )}
            {spec.disc ? (
              <DiscCard
                disc={spec.disc}
                picture={(url, label) => (
                  <button
                    type="button"
                    onClick={() => onOpenImage(url)}
                    aria-label={label}
                    className="absolute inset-0 transition hover:opacity-85"
                  >
                    <RetryImage src={url} alt="" fill sizes="80px" className="object-cover" />
                  </button>
                )}
              />
            ) : (
              <div className="flex flex-wrap gap-2">
                {spec.designs.map((d, j) => (
                  <button
                    key={j}
                    type="button"
                    onClick={() => onOpenImage(d.url)}
                    aria-label={`${t("custom.imagesLabel")} ${j + 1}`}
                    className="tap relative h-14 w-14 overflow-hidden rounded-xl border-2 border-line-2 bg-surface-2 transition hover:border-[var(--c)]"
                  >
                    <RetryImage src={d.url} alt="" fill sizes="56px" className="object-cover" />
                    <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center text-[10px] font-black leading-none tabular-nums text-white">
                      {designMark(spec.kind, d, t)}
                    </span>
                  </button>
                ))}
              </div>
            )}
            <SheetToggle spec={spec} name={[code, "sheet", number, several && i + 1].filter(Boolean).join("-")} />
          </li>
        ))}
      </ul>
      {request.note && (
        <div className="border-t border-line-2 px-3.5 py-2.5">
          <ExpandableNote text={request.note} className="text-[11px] text-ink-3" />
        </div>
      )}
    </section>
  );
}
