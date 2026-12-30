"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { deviceLabel } from "@/lib/disc-devices";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { sizeKey, type DiscOrder } from "@/lib/special";

/**
 * A disc medal of a placed order, as something to make it from: the game in large
 * letters, how many, for what device, and the customer's pictures if there are
 * any. Shared by the customer's order and the admin's board, so both read the
 * same thing.
 */
export function DiscCard({
  disc,
  picture,
  action,
}: {
  disc: DiscOrder;
  /** one picture, filling the square it is given: a button here, a link there */
  picture: (url: string, label: string) => React.ReactNode;
  /** beside the name */
  action?: React.ReactNode;
}) {
  const { t } = useCatalog();
  return (
    <div style={{ "--c": CUSTOM_ORDER_COLOR } as React.CSSProperties}>
      <div className="flex items-start gap-2">
        <h4 className="min-w-0 flex-1 text-balance break-words text-[17px] font-black leading-snug text-ink">
          <bdi>{disc.title}</bdi>
        </h4>
        {action}
        <span className="mt-0.5 shrink-0 rounded-full bg-[var(--c)] px-2.5 py-1 text-xs font-black leading-none tabular-nums text-white">
          ×{disc.copies}
        </span>
      </div>
      <p className="mt-1.5 flex flex-wrap gap-1.5 text-[12px] font-bold">
        <bdi className={`rounded-lg bg-surface-2 px-2.5 py-1 ${disc.device ? "text-ink-2" : "text-ink-3"}`}>{deviceLabel(disc.device, t)}</bdi>
        {disc.size && <span className="rounded-lg bg-surface-2 px-2.5 py-1 text-ink-2">{t(sizeKey("disc", disc.size))}</span>}
      </p>
      {disc.pictures.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label={t("special.disc.pictures")}>
          {disc.pictures.map((url, i) => (
            <li key={url} className="relative h-20 w-20 overflow-hidden rounded-xl border border-line-2 bg-surface-2">
              {picture(url, `${t("special.disc.picture")} ${i + 1}`)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
