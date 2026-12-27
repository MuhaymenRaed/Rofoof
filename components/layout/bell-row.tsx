"use client";

import Image from "next/image";
import Link from "next/link";
import { useCatalog } from "@/components/providers/store-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { Package } from "@/components/icons";
import { statusStep, statusStyle } from "@/lib/products";
import type { BellItem } from "@/lib/bell";

const STEPS = Object.keys(statusStep).length;

/** "3h ago", from the server's two times rather than the phone's clock. */
function useAgo() {
  const { t } = useCatalog();
  return (at: string, now: string) => {
    const minutes = Math.max(0, Math.round((Date.parse(now) - Date.parse(at)) / 60_000));
    if (minutes < 1) return t("notif.now");
    if (minutes < 60) return t("notif.minutes").replace("{n}", String(minutes));
    const hours = Math.round(minutes / 60);
    if (hours < 24) return t("notif.hours").replace("{n}", String(hours));
    return t("notif.days").replace("{n}", String(Math.round(hours / 24)));
  };
}

/** How far along an order is: one segment per step, filled up to where it is. */
function Progress({ step, color }: { step: number; color: string }) {
  return (
    <span aria-hidden="true" className="mt-2 flex gap-1">
      {Array.from({ length: STEPS }, (_, i) => (
        <span key={i} className="h-1 flex-1 rounded-full bg-surface-3" style={i <= step ? { background: color } : undefined} />
      ))}
    </span>
  );
}

/**
 * One line of the bell, and of the dashboard's preview of it. The picture says
 * what it is about: the parcel in its status's colour, the shop's own mascot for
 * a message, the products themselves when there are new ones.
 */
export function BellRow({ item, now, onNavigate }: { item: BellItem; now: string; onNavigate?: () => void }) {
  const { t, lang } = useCatalog();
  const ago = useAgo();

  let art: React.ReactNode;
  let title: string;
  let body: React.ReactNode;
  let href = "";
  let when: string | null = item.at;

  if (item.kind === "order") {
    const { order } = item;
    const meta = statusStyle[order.status];
    art = (
      <span
        className="grid h-11 w-11 place-items-center rounded-2xl"
        style={{ color: meta.color, background: `color-mix(in srgb, ${meta.color} 14%, var(--surface))` }}
      >
        <Package size={20} />
      </span>
    );
    title = t("notif.order").replace("{code}", order.code);
    body = (
      <>
        <span className="font-bold" style={{ color: meta.color }}>
          {t(meta.key)}
        </span>
        <Progress step={statusStep[order.status]} color={meta.color} />
      </>
    );
    href = `/orders?code=${encodeURIComponent(order.code)}`;
    // Moved on, but from before the time was kept: better none than the wrong one.
    if (order.status !== "review" && !order.movedAt) when = null;
  } else if (item.kind === "message") {
    const { message } = item;
    art = (
      <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-soft">
        <Image src="/logo.png" alt="" width={30} height={30} className="h-7 w-7 object-contain" />
      </span>
    );
    title = lang === "ar" ? message.titleAr : message.titleEn || message.titleAr;
    const text = lang === "ar" ? message.bodyAr : message.bodyEn || message.bodyAr;
    body = text && <bdi>{text}</bdi>;
    href = message.link;
  } else {
    const shown = item.products.filter((p) => p.image).slice(0, 4);
    art = (
      <span className={`grid h-11 w-11 gap-0.5 overflow-hidden rounded-2xl bg-surface-2 ${shown.length > 1 ? "grid-cols-2" : ""}`}>
        {(shown.length === 3 ? shown.slice(0, 2) : shown).map((p) => (
          <span key={p.id} className="relative block">
            <RetryImage src={p.image!} alt="" fill sizes="44px" className="object-cover" />
          </span>
        ))}
      </span>
    );
    title = t("notif.new").replace("{n}", String(item.products.length));
    body = t("notif.newBody");
    href = "/store?sort=newest";
  }

  const inner = (
    <>
      <span className="shrink-0">{art}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 text-pretty text-[13px] font-extrabold leading-snug text-ink">
            {/* <bdi>: a message with no English version shows its Arabic, full stop and all. */}
            <bdi>{title}</bdi>
          </span>
          {when && <span className="shrink-0 text-[10px] font-semibold text-ink-3">{ago(when, now)}</span>}
        </span>
        {body && <span className="mt-0.5 block whitespace-pre-line text-pretty text-xs leading-relaxed text-ink-2">{body}</span>}
      </span>
      {item.unread && (
        <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-brand">
          <span className="sr-only">{t("notif.isNew")}</span>
        </span>
      )}
    </>
  );
  const row = `flex w-full items-start gap-3 px-4 py-3.5 text-start ${item.unread ? "bg-brand-soft/60" : ""}`;
  return href ? (
    <Link href={href} onClick={onNavigate} className={`tap-soft transition hover:bg-surface-2 ${row}`}>
      {inner}
    </Link>
  ) : (
    <div className={row}>{inner}</div>
  );
}
