"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { RetryImage } from "@/components/ui/retry-image";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers/store-provider";
import { StatusPill } from "@/components/ui/status-pill";
import { ExpandableNote } from "@/components/ui/expandable-note";
import {
  X,
  Package,
  Phone,
  MapPin,
  Check,
  ChevronEnd,
  Copy,
  Droplet,
  Sparkles,
  Tag,
  Photo,
  Download,
  Printer,
  Trash,
  Whatsapp,
  CUSTOM_TYPE_ICON,
} from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { downloadImageGroupsAsZip, type ImageGroup } from "@/lib/zip";
import { provinceLabelKey } from "@/lib/provinces";
import { whatsappChatUrl } from "@/lib/contact";
import { buildOrderConfirmationMessage } from "@/lib/order-message";
import {
  statusStyle,
  CUSTOM_ORDER_COLOR,
  CUSTOM_TYPE_LABEL,
  MANUAL_ORDER_COLOR,
  PRINT_FILE_COLOR,
  WATERPROOF_CUSTOM_KINDS,
  orderItemImage,
  orderItemFinish,
  qtyMeaning,
  type Finish,
  type Order,
  type OrderItem,
  type OrderStatus,
} from "@/lib/products";
import { announceOrdersAction } from "@/lib/actions/notifications";
import {
  updateOrderStatusAction,
  updateManyOrderStatusesAction,
  loadMoreOrdersAction,
  cancelOrderAdminAction,
} from "@/lib/actions/orders";
import {
  designMark,
  pictureNames,
  requestLineLabel,
  requestSummary,
  specPictures,
  splitSpecialItems,
  type DiscOrder,
  type OrderItemSpec,
  type PieceSize,
} from "@/lib/special";
import { DiscCard } from "@/components/special/disc-card";
import { RequestHeader } from "@/components/special/order-request";
import { SheetToggle } from "@/components/special/sheet-toggle";
import { usePaginatedList } from "@/lib/hooks/use-paginated-list";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

/**
 * The journey, in order. `shifted()` walks it for the bulk forward/back
 * buttons, so its order IS the order the arrows move through — `preparing`
 * sits between accepted and shipped here for exactly that reason.
 */
const FLOW: OrderStatus[] = [
  "review",
  "accepted",
  "preparing",
  "shipped",
  "delivered",
];

function shifted(status: OrderStatus, dir: 1 | -1): OrderStatus | null {
  const i = FLOW.indexOf(status) + dir;
  return i >= 0 && i < FLOW.length ? FLOW[i] : null;
}

/**
 * The finish as a pill. Waterproof is filled sky so it is the first thing the
 * eye lands on; regular is outlined so it reads as "checked: the plain one"
 * rather than as a warning. Renders nothing where the choice doesn't exist —
 * a brooch, a medal — so those lines stay uncluttered.
 *
 * `long` spells regular out as "not waterproof" for the set headings, where
 * there is room and where the admin picks which stack of vinyl to load.
 */
function FinishChip({ finish, long }: { finish: Finish | null; long?: boolean }) {
  const { t } = useStore();
  if (!finish) return null;
  if (finish === "waterproof") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-[10px] font-black text-white">
        <Droplet size={10} />
        {t("badge.waterproof")}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-[10px] font-bold text-ink-2">
      {long ? t("dash.finishRegularLong") : t("dash.finishRegular")}
    </span>
  );
}

/**
 * Which size of a product to make. Large is filled and small outlined, so two
 * lines of one design can't be read as the same thing.
 */
function SizeChip({ size }: { size: PieceSize | undefined }) {
  const { t } = useStore();
  if (!size) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full border border-ink px-2 py-0.5 text-[10px] font-black ${
        size === "large" ? "bg-ink text-surface" : "text-ink"
      }`}
    >
      {t(`special.brooch.${size}`)}
    </span>
  );
}

/** Copies the name of a disc, to look its cover up with. */
function CopyName({ text }: { text: string }) {
  const { t } = useStore();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(id);
  }, [copied]);
  return (
    <button
      type="button"
      // Without the permission the name can still be selected by hand.
      onClick={() => navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {})}
      className="tap inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-line px-2 text-[11px] font-bold text-ink-2 transition hover:text-ink"
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      {t(copied ? "dash.copied" : "dash.copyName")}
    </button>
  );
}

/**
 * Admin orders — one full-width row card per order. Clicking a row opens a
 * detail modal with the complete order + direct status control. A top bar
 * bulk-moves the checked orders one step forward/back.
 */
export function OrdersBoard({
  initialOrders,
  initialHasMore,
  printMasters = {},
}: {
  initialOrders: Order[];
  initialHasMore: boolean;
  /**
   * Catalogue photo URL to its print master, for every product that has one.
   *
   * Passed in from the admin page rather than read off the shared product list,
   * because that list is the public catalogue and is deliberately stripped of
   * print masters (see getProducts()). Defaults to {}, which renders exactly as
   * the board did before print files existed.
   */
  printMasters?: Record<string, string>;
}) {
  const { t, lang, getProduct } = useStore();
  const router = useRouter();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detailCode, setDetailCode] = useState<string | null>(null);
  /** the shelf could not cover an order the admin tried to accept */
  const [stockError, setStockError] = useState(false);
  /** The board offered a status the database doesn't have yet. */
  const [statusUnsupported, setStatusUnsupported] = useState(false);
  const [, startTransition] = useTransition();

  // Live-reflect new orders and buyer cancellations (INSERT/DELETE/UPDATE)
  // without the admin needing to refresh.
  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    const channel = supabase
      .channel("admin-orders")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        router.refresh(),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [router]);

  const {
    items: orders,
    hasMore,
    sentinelRef,
    setItems: setOrders,
  } = usePaginatedList(initialOrders, initialHasMore, async (offset) => {
    const page = await loadMoreOrdersAction(offset);
    return { items: page.orders, hasMore: page.hasMore };
  });

  const detail = detailCode ? orders.find((o) => o.code === detailCode) ?? null : null;
  const allSelected = orders.length > 0 && selected.size === orders.length;

  function toggleSelect(code: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  /** Set ONE order to an exact status (optimistic, reverted on failure). */
  function setStatus(code: string, current: OrderStatus, next: OrderStatus) {
    if (next === current) return;
    setOrders((prev) => prev.map((o) => (o.code === code ? { ...o, status: next } : o)));
    startTransition(async () => {
      const res = await updateOrderStatusAction(code, next);
      if (!res.ok) {
        setOrders((prev) => prev.map((o) => (o.code === code ? { ...o, status: current } : o)));
        // Reverting alone looks like the click did nothing. Name the reason.
        if (res.error === "out_of_stock") setStockError(true);
        else if (res.error === "status_unsupported") setStatusUnsupported(true);
      }
    });
  }

  /** Move every selected order a step forward/back in one action. */
  function bulkMove(dir: 1 | -1) {
    const updates = orders
      .filter((o) => selected.has(o.code))
      .map((o) => ({ code: o.code, status: shifted(o.status, dir) }))
      .filter((u): u is { code: string; status: OrderStatus } => u.status !== null);
    if (updates.length === 0) return;

    const before = new Map(orders.map((o) => [o.code, o.status]));
    setOrders((prev) =>
      prev.map((o) => {
        const u = updates.find((x) => x.code === o.code);
        return u ? { ...o, status: u.status } : o;
      }),
    );
    startTransition(async () => {
      const res = await updateManyOrderStatusesAction(updates);
      if (res.failed.length > 0) {
        setOrders((prev) =>
          prev.map((o) =>
            res.failed.includes(o.code) ? { ...o, status: before.get(o.code) ?? o.status } : o,
          ),
        );
        // Same courtesy as the single-order path: a row of cards snapping back
        // with no explanation is the thing being avoided here.
        if (res.reason === "status_unsupported") setStatusUnsupported(true);
        else if (res.reason === "out_of_stock") setStockError(true);
      }
      // The customers' phones, a few at a time, without holding the board up.
      if (dir === 1) {
        const moved = updates.map((u) => u.code).filter((c) => !res.failed.includes(c));
        for (let i = 0; i < moved.length; i += 10) void announceOrdersAction(moved.slice(i, i + 10)).catch(() => {});
      }
    });
  }

  return (
    <div>
      {/* Accepting is what takes the pieces off the shelf, so it's the step
          that can fail for lack of them. Say so, and stay until dismissed —
          the card silently snapping back is not an explanation. */}
      {/* The deploy landed before the SQL did. Distinct from the stock warning
          because the remedy is not the admin's to guess at: one file, run once.
          Red rather than amber — nothing will move until it is done. */}
      {statusUnsupported && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl bg-red-500/10 px-3.5 py-3 text-xs font-semibold leading-relaxed text-red-500">
          <span className="flex-1">{t("dash.statusNeedsMigration")}</span>
          <button
            type="button"
            onClick={() => setStatusUnsupported(false)}
            aria-label={t("aria.close")}
            className="tap shrink-0 rounded-lg p-0.5 transition hover:bg-red-500/20"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {stockError && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl bg-amber-500/10 px-3.5 py-3 text-xs font-semibold text-amber-700">
          <span className="flex-1">{t("dash.acceptOutOfStock")}</span>
          <button
            type="button"
            onClick={() => setStockError(false)}
            aria-label={t("aria.close")}
            className="tap shrink-0 rounded-lg p-0.5 transition hover:bg-amber-500/20"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Bulk actions bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line-2 bg-surface p-3 card-shadow">
        <label className="flex cursor-pointer items-center gap-2 text-[13px] font-bold text-ink">
          <input
            type="checkbox"
            checked={allSelected}
            onChange={() =>
              setSelected(allSelected ? new Set() : new Set(orders.map((o) => o.code)))
            }
            className="h-4 w-4 accent-brand"
          />
          {t("dash.selectAll")}
        </label>
        {selected.size > 0 && (
          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-[11px] font-bold text-brand">
            {selected.size} {t("dash.selected")}
          </span>
        )}
        <div className="ms-auto flex gap-2">
          <button
            type="button"
            onClick={() => bulkMove(-1)}
            disabled={selected.size === 0}
            className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="ltr:rotate-180">
              <ChevronEnd size={14} />
            </span>
            {t("dash.prevStep")}
          </button>
          <button
            type="button"
            onClick={() => bulkMove(1)}
            disabled={selected.size === 0}
            className="tap cta inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-40"
          >
            {t("dash.nextStep")}
            <span className="rtl:rotate-180">
              <ChevronEnd size={14} />
            </span>
          </button>
        </div>
      </div>

      {/* One order per row */}
      {orders.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line py-16 text-center text-sm text-ink-3">
          {t("dash.empty")}
        </p>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => {
            // An order raised by hand is neither a customer's custom request nor
            // an ordinary sale, so it gets its own accent rather than borrowing
            // the custom-request magenta.
            const hasManual = o.items.some((i) => i.customKind === "manual");
            const accent = o.isCustom
              ? CUSTOM_ORDER_COLOR
              : hasManual
                ? MANUAL_ORDER_COLOR
                : statusStyle[o.status].color;
            const isSelected = selected.has(o.code);
            // Special requests are named one by one; the rest of the order is
            // summed up in a line.
            const { requests, rest } = splitSpecialItems(o.items);
            const first = rest[0];
            const firstName = first ? (lang === "ar" ? first.nameAr : first.nameEn) : "";
            const itemCount = rest.reduce((n, i) => n + i.qty, 0);
            const typeMeta = o.customType ? CUSTOM_TYPE_LABEL[o.customType] : null;
            // Pieces by finish, so a basket that mixes waterproof stickers with
            // plain ones announces itself here rather than only once opened.
            // Regular is counted only where it is a choice (see
            // orderItemFinish) and shown only next to a waterproof count — an
            // all-regular order is the ordinary case and needs no label.
            let waterproofPieces = 0;
            let regularPieces = 0;
            for (const i of o.items) {
              const finish = orderItemFinish(i, getProduct(i.productId));
              if (finish === "waterproof") waterproofPieces += i.qty;
              else if (finish === "regular") regularPieces += i.qty;
            }
            return (
              <article
                key={o.code}
                onClick={() => setDetailCode(o.code)}
                className={`tap flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border bg-surface p-4 card-shadow transition hover:-translate-y-0.5 hover:border-brand sm:gap-4 sm:px-5 ${
                  isSelected ? "border-brand ring-2 ring-brand/25" : "border-line-2"
                }`}
                style={
                  o.isCustom && !isSelected
                    ? {
                        borderColor: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 40%, transparent)`,
                        background: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 4%, var(--surface))`,
                      }
                    : undefined
                }
              >
                {/* accent: status color, or the custom-request signature color */}
                <span className="h-12 w-1.5 shrink-0 rounded-full" style={{ background: accent }} />

                <input
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => toggleSelect(o.code)}
                  onClick={(e) => e.stopPropagation()}
                  aria-label={o.code}
                  className="h-4 w-4 shrink-0 accent-brand"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-sm font-extrabold text-ink">{o.code}</span>
                    {o.isCustom && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black text-white"
                        style={{ background: CUSTOM_ORDER_COLOR }}
                      >
                        <Sparkles size={9} />
                        {t("custom.badge")}
                        {typeMeta && ` · ${lang === "ar" ? typeMeta.ar : typeMeta.en}`}
                      </span>
                    )}
                    {hasManual && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black text-white"
                        style={{ background: MANUAL_ORDER_COLOR }}
                      >
                        <Tag size={9} />
                        {t("dash.manualBadge")}
                      </span>
                    )}
                    {waterproofPieces > 0 && (
                      <>
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-600 px-2 py-0.5 text-[9px] font-black text-white">
                          <Droplet size={9} />
                          {t("dash.finishWaterproofCount").replace("{n}", String(waterproofPieces))}
                        </span>
                        {regularPieces > 0 && (
                          <span className="inline-flex items-center rounded-full border border-line px-2 py-0.5 text-[9px] font-bold text-ink-2">
                            {t("dash.finishRegularCount").replace("{n}", String(regularPieces))}
                          </span>
                        )}
                      </>
                    )}
                    <span className="text-[11px] text-ink-3" dir="ltr">
                      {o.date}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[13px] font-bold text-ink-2">
                    {o.customer}
                    <span className="ms-2 text-[11px] font-semibold text-ink-3">
                      <span dir="ltr">{o.phone}</span>
                    </span>
                  </p>
                  {requests.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {requests.slice(0, 3).map((r) => {
                        const Icon = CUSTOM_TYPE_ICON[r.kind];
                        return (
                          <span
                            key={r.key}
                            className="inline-flex max-w-full items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-bold"
                            style={{
                              color: CUSTOM_ORDER_COLOR,
                              background: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 11%, transparent)`,
                            }}
                          >
                            <Icon size={12} className="shrink-0" />
                            <span className="truncate">
                              {lang === "ar" ? r.nameAr : r.nameEn || r.nameAr}: {requestSummary(r, t)}
                            </span>
                          </span>
                        );
                      })}
                      {requests.length > 3 && (
                        <span className="self-center text-[11px] font-bold text-ink-3">+{requests.length - 3}</span>
                      )}
                    </div>
                  )}
                  {rest.length > 0 && (
                    <p className="mt-1 flex items-center gap-1.5 truncate text-[12px] text-ink-3">
                      <Package size={12} className="shrink-0" />
                      <span className="truncate">
                        {firstName}
                        {rest.length > 1 && ` +${rest.length - 1}`}
                      </span>
                      <span className="shrink-0">
                        · {itemCount} {t("dash.itemsLabel")}
                      </span>
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <StatusPill status={o.status} />
                  <span className="text-sm font-black text-brand">{formatPrice(o.total, lang)}</span>
                </div>

                <span className="shrink-0 text-ink-3 rtl:rotate-180" aria-hidden>
                  <ChevronEnd size={16} />
                </span>
              </article>
            );
          })}
        </div>
      )}

      {orders.length > 0 && (
        <div ref={sentinelRef} className="p-4 text-center text-xs font-semibold text-ink-3">
          {hasMore ? t("dash.loadingMore") : t("dash.allLoaded")}
        </div>
      )}

      {detail && (
        <OrderDetailsModal
          order={detail}
          printMasters={printMasters}
          onClose={() => setDetailCode(null)}
          onSetStatus={(next) => setStatus(detail.code, detail.status, next)}
          onCancelled={() => {
            // Optimistic: drop it now; the server already deleted it.
            setOrders((prev) => prev.filter((o) => o.code !== detail.code));
            setSelected((prev) => {
              const next = new Set(prev);
              next.delete(detail.code);
              return next;
            });
            setDetailCode(null);
          }}
        />
      )}
    </div>
  );
}

/* ---------------------------- Details modal ----------------------------- */

/** One labelled set of artwork within an order — a printable batch. */
interface ArtworkGroup {
  /** localized heading */
  label: string;
  /** ASCII slug used as the folder name inside a multi-set ZIP */
  folder: string;
  urls: string[];
  /**
   * The print masters behind those designs — admin-only, and the files that
   * actually go to the cutter. `urls` above is what the CUSTOMER sees in their
   * order tracking: the styled catalogue photo. This is the artwork it is
   * produced from, uploaded beside it in the product editor.
   *
   * Empty for custom requests, and that is not an omission: a customer's own
   * upload IS the file to print, so there is no second version of it. Also
   * empty for a catalogue design whose product has no print master yet, which
   * the set says out loud rather than silently showing a shorter grid.
   */
  printUrls: string[];
  /** how many separate requests fed this set */
  requestCount: number;
  accent: string;
  /** the grouping is unknown for this order — see the legacy branch below */
  ungrouped: boolean;
  /**
   * What the set is printed on. A set is one kind AND one finish: waterproof
   * stickers and plain ones are cut from different vinyl, so pooling them
   * would hand the admin a grid with no way to tell which is which — the very
   * thing the kind split was meant to end. Null where there is no choice.
   */
  finish: Finish | null;
  /** the same for a product sold large and small: a set is one size */
  size?: PieceSize;
  /** the kind/category alone, so the finishes and sizes of one kind sort together */
  base: string;
  /**
   * A pooled legacy set whose lines don't all share one finish. The finish is
   * then unknowable per image, and the set says so instead of guessing.
   */
  mixedFinish: boolean;
  /**
   * A special order's line: one sticker sheet, or one run of medals, brooches
   * or posters. Its designs' pictures are `urls`, in the same order. How many
   * copies of each, and which size, is on the picture here and in the names of
   * the downloaded files. A disc's pictures only explain it (DiscCard).
   */
  spec?: OrderItemSpec;
  /** which of the order's special requests that line belongs to */
  request?: number;
}

function OrderDetailsModal({
  order,
  printMasters,
  onClose,
  onSetStatus,
  onCancelled,
}: {
  order: Order;
  /** catalogue photo URL to its print master — see OrdersBoard */
  printMasters: Record<string, string>;
  onClose: () => void;
  onSetStatus: (next: OrderStatus) => void;
  /** the order was deleted server-side — drop it from the board */
  onCancelled: () => void;
}) {
  const { t, lang, getProduct, categoryLabel } = useStore();
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [cancelError, setCancelError] = useState(false);
  const [cancelling, startCancel] = useTransition();

  function cancelOrder() {
    if (!confirmingCancel) {
      setConfirmingCancel(true);
      return;
    }
    setCancelError(false);
    startCancel(async () => {
      const res = await cancelOrderAdminAction(order.code);
      if (!res.ok) {
        setCancelError(true);
        setConfirmingCancel(false);
        return;
      }
      onCancelled();
    });
  }

  const accent = order.isCustom ? CUSTOM_ORDER_COLOR : statusStyle[order.status].color;
  const typeMeta = order.customType ? CUSTOM_TYPE_LABEL[order.customType] : null;

  /**
   * "Confirm via WhatsApp" — opens a chat with THIS customer, pre-filled with
   * the whole order and the confirmation question.
   *
   * Always composed in Arabic: it is addressed to the customer, not to whoever
   * has the dashboard open in English. Null when the stored number isn't a
   * dialable Iraqi mobile, which the button below reports rather than hides.
   */
  const confirmHref = whatsappChatUrl(order.phone, buildOrderConfirmationMessage(order, "ar"));

  /** The order's special requests, each gathered from the lines it became. */
  const { requests } = useMemo(() => splitSpecialItems(order.items), [order]);

  /** The artwork to print for one line: buyer upload → chosen design → cover. */
  function itemImage(it: Order["items"][number]): string | undefined {
    return orderItemImage(it, getProduct(it.productId));
  }

  /**
   * The order's artwork, split into the sets the admin actually works in.
   *
   * A basket can hold several custom requests of different kinds, and they used
   * to pool their images into one flat grid — leaving no way to tell a sticker
   * design from a brooch one, or to fetch just the stickers to cut first. Each
   * kind is its own set now, alongside a set per store category for the
   * catalogue designs in the same order.
   *
   * Each set is further one FINISH: two sticker requests, one waterproof and
   * one not, are two sets with two download buttons and two ZIP folders. They
   * were one set before, and the admin was left to work out from the item list
   * which of the pooled thumbnails wanted the laminated vinyl.
   */
  const groups = useMemo<ArtworkGroup[]>(() => {
    // Kept as three parallel maps, and every array rebuilt rather than pushed
    // into: the URLs come straight off the order's items, and appending to one
    // of those in place would be mutating props.
    type GroupMeta = Omit<ArtworkGroup, "urls" | "printUrls" | "requestCount">;
    const meta = new Map<string, GroupMeta>();
    const urlsByKey = new Map<string, string[]>();
    const printByKey = new Map<string, string[]>();
    const countByKey = new Map<string, number>();
    // Insertion order, so the sets appear as they were added rather than in
    // whatever order a Map happens to iterate.
    const keys: string[] = [];

    const push = (
      key: string,
      make: () => GroupMeta,
      urls: string[],
      /**
       * The print masters for those designs, where they exist. Defaulted, so
       * the custom-request branches below say nothing about print files — a
       * customer's upload has no second version to send to the cutter.
       */
      printUrls: string[] = [],
    ) => {
      if (urls.length === 0) return;
      if (!meta.has(key)) {
        meta.set(key, make());
        keys.push(key);
      }
      urlsByKey.set(key, [...(urlsByKey.get(key) ?? []), ...urls]);
      printByKey.set(key, [...(printByKey.get(key) ?? []), ...printUrls]);
      countByKey.set(key, (countByKey.get(key) ?? 0) + 1);
    };

    // Folder slugs stay ASCII (see ImageGroup), and carry the finish so the
    // whole-order ZIP unpacks as `sticker-waterproof/` beside
    // `sticker-regular/` — unambiguous even after the browser tab is gone.
    const slug = (base: string, finish: Finish | null) => (finish ? `${base}-${finish}` : base);

    // --- custom requests, one set per kind and finish (two waterproof sticker
    // requests merge, so "download the waterproof stickers" means all of them)
    //
    // A special order is the exception: each of its lines is a job with its own
    // counts, one sheet or one run, so each is a set of its own. Pooling two
    // sheets would lose which sticker goes on which.
    const nth = new Map<string, number>();
    for (const [index, it] of order.items.entries()) {
      if (!it.customKind || it.customKind === "manual") continue;
      const kind = it.customKind;
      // A custom line's kind alone decides; there is no product to look up.
      const finish = orderItemFinish(it, undefined);
      if (it.spec) {
        const { spec } = it;
        const job = spec.kind === "sticker" ? "sheet" : spec.kind;
        const n = (nth.get(job) ?? 0) + 1;
        nth.set(job, n);
        push(
          `special:${index}`,
          () => ({
            // The request it belongs to carries the product's name.
            label: requestLineLabel(spec, t),
            request: requests.findIndex((r) => r.lines.some((l) => l.item === it)),
            folder: slug(spec.kind === "sticker" && spec.size ? `${job}-${n}-${spec.size}` : `${job}-${n}`, finish),
            accent: CUSTOM_ORDER_COLOR,
            ungrouped: false,
            finish,
            base: `special:${index}`,
            mixedFinish: false,
            spec,
          }),
          specPictures(spec),
        );
        continue;
      }
      push(
        `custom:${kind}:${finish ?? ""}`,
        () => ({
          label: `${t("custom.badge")} · ${lang === "ar" ? CUSTOM_TYPE_LABEL[kind].ar : CUSTOM_TYPE_LABEL[kind].en}`,
          folder: slug(kind, finish),
          accent: CUSTOM_ORDER_COLOR,
          ungrouped: false,
          finish,
          base: `custom:${kind}`,
          mixedFinish: false,
        }),
        it.customImages,
      );
    }

    // --- orders placed before per-line grouping was recorded: the images exist
    // only as the merged array. Shown as one set and labelled as such, rather
    // than split on a guess — the admin prints from these.
    if (meta.size === 0 && order.customImages.length > 0) {
      const kind = order.customType;
      // The finish IS known per line even here — `order_items.waterproof`
      // predates the grouping — just not per image. So the set can still say
      // "all waterproof" or "all regular" when that is the truth, and only a
      // pooled set whose lines disagree has to admit it can't tell.
      const lines = order.items.filter((i) => i.productId === "" && i.customKind !== "manual");
      const wetLines = lines.filter((i) => i.waterproof).length;
      const anyWet = wetLines > 0 || order.customWaterproof;
      const allWet = anyWet && wetLines === lines.length;
      const finish: Finish | null = allWet
        ? "waterproof"
        : !anyWet && kind && WATERPROOF_CUSTOM_KINDS.includes(kind)
          ? "regular"
          : null;
      push(
        "custom:legacy",
        () => ({
          label: kind
            ? `${t("custom.badge")} · ${lang === "ar" ? CUSTOM_TYPE_LABEL[kind].ar : CUSTOM_TYPE_LABEL[kind].en}`
            : t("custom.imagesLabel"),
          folder: slug(kind ?? "custom", finish),
          accent: CUSTOM_ORDER_COLOR,
          ungrouped: true,
          finish,
          base: "custom:legacy",
          mixedFinish: anyWet && !allWet,
        }),
        order.customImages,
      );
    }

    // --- catalogue designs, one set per store category and finish (medals,
    // waterproof stickers, plain stickers…)
    for (const it of order.items) {
      // Custom requests had their sets above; this is what came off the shelf.
      if (it.customKind) continue;
      const url = itemImage(it);
      if (!url) continue;
      const product = getProduct(it.productId);
      const code = product?.categories[0] ?? "";
      const finish = orderItemFinish(it, product);
      /**
       * The print master for the exact design this line bought.
       *
       * Looked up by `url`, which is already the resolved per-line picture —
       * the package design the shopper picked, not the package cover — so a
       * basket of three designs out of a twelve-design pack yields those three
       * masters and not twelve.
       *
       * Skipped entirely for a buyer's own upload: `customImageUrl` is not one
       * of the product's photos, and that upload IS the file to print.
       *
       * Read from the admin map rather than from `product`, which comes off the
       * public catalogue and carries no masters. That also means a product the
       * shop has since deactivated still resolves — an order placed for
       * something withdrawn last week still has to be produced.
       */
      const master = it.customImageUrl ? undefined : printMasters[url];
      push(
        `product:${code}:${finish ?? ""}:${it.size ?? ""}`,
        () => ({
          label: code
            ? `${t("dash.productDesigns")} · ${categoryLabel(code)}`
            : t("dash.productDesigns"),
          folder: slug([code ? `store-${code}` : "store", ...(it.size ? [it.size] : [])].join("-"), finish),
          accent: "var(--brand)",
          ungrouped: false,
          finish,
          size: it.size,
          base: `product:${code}`,
          mixedFinish: false,
        }),
        [url],
        master ? [master] : [],
      );
    }

    // Both finishes of one kind sit side by side — "Sticker · regular" directly
    // above "Sticker · waterproof" — in the order the kind first appeared, so
    // the comparison the admin needs to make is between neighbours. Sorted on
    // a copy: `keys` is insertion order and stays that way.
    const baseRank = new Map<string, number>();
    for (const key of keys) {
      const base = meta.get(key)!.base;
      if (!baseRank.has(base)) baseRank.set(base, baseRank.size);
    }
    const finishRank = (f: Finish | null) => (f === "waterproof" ? 1 : 0);
    const ordered = [...keys].sort((a, b) => {
      const ma = meta.get(a)!;
      const mb = meta.get(b)!;
      return (
        baseRank.get(ma.base)! - baseRank.get(mb.base)! ||
        finishRank(ma.finish) - finishRank(mb.finish) ||
        Number(ma.size === "small") - Number(mb.size === "small")
      );
    });

    return ordered.map((key) => ({
      ...meta.get(key)!,
      urls: urlsByKey.get(key) ?? [],
      // Deduped: two lines buying two designs of one product contribute the
      // same master twice, and a set that listed it twice would read as two
      // things to print.
      printUrls: [...new Set(printByKey.get(key) ?? [])],
      requestCount: countByKey.get(key) ?? 1,
    }));
    // itemImage is a stable local helper over getProduct, which IS listed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order, requests, lang, t, getProduct, categoryLabel, printMasters]);

  /**
   * The order's lines as one list, with TRUE replicates folded together. A
   * special order's lines are not among them: each request is a row of its own.
   *
   * A replicate is the same request placed more than once: identical kind,
   * finish, note, price and — the part that decides it — the identical set of
   * artwork. Two poster requests carrying ten DIFFERENT designs are two jobs,
   * not one job doubled, and are left as two rows. Two carrying the same five
   * designs are one job to do twice, and become a single row marked ×2.
   *
   * This is the only place a custom request can gain a replicate count at all:
   * there is no + control on one anywhere in the cart, so ordering the same
   * artwork twice is how a customer asks for two of it.
   */
  const lines = useMemo<{ item: OrderItem; replicas: number; total: number }[]>(() => {
    const out: { item: OrderItem; replicas: number; total: number }[] = [];
    const seen = new Map<string, number>(); // dup key -> index in `out`
    for (const it of order.items) {
      if (it.spec) continue;
      // Catalogue and manual lines already carry their own count in `qty`; only
      // classic custom requests are folded.
      if (qtyMeaning(it) !== "pieces") {
        out.push({ item: it, replicas: 1, total: it.lineTotal });
        continue;
      }
      const key = [
        it.customKind,
        it.waterproof,
        it.note ?? "",
        it.manualTotal ?? "",
        it.unitPrice,
        it.qty,
        it.customImages.join("\n"),
      ].join("|");
      const at = seen.get(key);
      if (at === undefined) {
        seen.set(key, out.length);
        out.push({ item: it, replicas: 1, total: it.lineTotal });
      } else {
        out[at].replicas += 1;
        out[at].total += it.lineTotal;
      }
    }
    return out;
  }, [order]);

  const totalImages = groups.reduce((n, g) => n + g.urls.length, 0);
  const totalPrint = groups.reduce((n, g) => n + g.printUrls.length, 0);

  /**
   * Which half of a set a download is after.
   *
   *  - "designs" — the pictures, as the customer sees them. What this panel has
   *    always offered.
   *  - "print"   — the production masters behind them.
   *  - "both"    — one archive with the pair kept apart, so the admin can hand
   *    the print folder straight to whoever cuts it.
   */
  type DownloadWhat = "designs" | "print" | "both";

  /**
   * ZIP folder layout for a download.
   *
   * Folders only where they earn their keep: one set of one kind unpacks flat,
   * as it always has. A download that spans several sets keeps the per-set
   * folders, and one that carries both halves keeps them in separate folders so
   * a catalogue photo can never be mistaken for the file to print — which,
   * printed, is the one mistake here that costs materials.
   */
  function payloadFor(sets: ArtworkGroup[], what: DownloadWhat): ImageGroup[] {
    const many = sets.length > 1;
    const bothHalves = what === "both" && sets.some((g) => g.printUrls.length > 0);
    const out: ImageGroup[] = [];
    for (const g of sets) {
      if (what !== "print") {
        out.push({
          folder: many ? g.folder : bothHalves ? "designs" : "",
          urls: g.urls,
          // The copies go in the file name, where they survive the download.
          names: g.spec && !g.spec.disc ? pictureNames(g.spec.designs) : undefined,
        });
      }
      if (what !== "designs" && g.printUrls.length > 0) {
        out.push({
          folder: many ? `${g.folder}-print` : what === "print" ? "" : "print",
          urls: g.printUrls,
        });
      }
    }
    return out;
  }

  /** which download is running right now, or null — see `keyFor` */
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState(false);

  /**
   * Identity of one download button. Folder slugs are `[a-z-]`, so ":" can't
   * collide with one — and the whole-order buttons get a name rather than the
   * empty string they used to share with "no folder".
   */
  const keyFor = (scope: string, what: DownloadWhat) => `${scope}:${what}`;

  async function download(key: string, sets: ArtworkGroup[], what: DownloadWhat, suffix: string) {
    setDownloadError(false);
    setDownloadingKey(key);
    try {
      await downloadImageGroupsAsZip(payloadFor(sets, what), `${order.code}-${suffix}.zip`);
    } catch {
      setDownloadError(true);
    } finally {
      setDownloadingKey(null);
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  /** One set of artwork: what it is, its pictures, and its own download. */
  const artworkSet = (g: ArtworkGroup) => (
      <div
        key={g.folder}
        className="rounded-2xl border p-3"
        style={{
          borderColor: `color-mix(in srgb, ${g.accent} 35%, transparent)`,
          background: `color-mix(in srgb, ${g.accent} 5%, var(--surface))`,
        }}
      >
        <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-[12px] font-bold text-ink" style={{ color: g.accent }}>
            {g.label}
          </span>
          {/* The finish, right beside the kind: this is the line the
              admin reads before loading the vinyl. */}
          <FinishChip finish={g.finish} long />
          <SizeChip size={g.size} />
          <span className="text-[11px] font-semibold text-ink-3">
            {!g.spec && `${g.urls.length} ${t("dash.itemsLabel")}`}
            {/* Several CUSTOM requests of one kind pooled into a set.
                This used to read "· ×2", the notation for "make two
                of these" — it is not: it is two separate requests
                whose artwork happens to print together. It now says
                which it is, and is hidden for catalogue sets, where
                every line contributes one design and the count only
                ever repeated the number of thumbnails. */}
            {g.base.startsWith("custom:") &&
              g.requestCount > 1 &&
              ` · ${t("dash.fromRequests")} ${g.requestCount}`}
          </span>
          <button
            type="button"
            onClick={() =>
              download(keyFor(g.folder, "designs"), [g], "designs", g.folder)
            }
            disabled={downloadingKey !== null}
            className="tap ms-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:text-white disabled:opacity-60"
            style={{ borderColor: g.accent, color: g.accent }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = g.accent;
              e.currentTarget.style.color = "#fff";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "";
              e.currentTarget.style.color = g.accent;
            }}
          >
            <Download size={12} />
            {downloadingKey === keyFor(g.folder, "designs")
              ? t("dash.downloading")
              : t("dash.downloadGroup")}
          </button>
        </div>

        {g.ungrouped && (
          <p className="mb-2 text-[11px] font-semibold text-amber-600">
            {t("dash.artworkUngrouped")}
            {/* The item list below still knows each line's finish,
                so send the admin there rather than leave a pooled
                grid looking like it's all one thing. */}
            {g.mixedFinish && ` ${t("dash.artworkMixedFinish")}`}
          </p>
        )}

        <div className="grid grid-cols-5 gap-2">
          {g.urls.map((url, i) => (
            <a
              key={`${url}-${i}`}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="tap relative aspect-square overflow-hidden rounded-lg border border-line-2 transition hover:opacity-80"
            >
              <RetryImage src={url} alt="" fill sizes="72px" className="object-cover" />
              {/* How many of this design, on the design itself. */}
              {g.spec?.designs[i] && (
                <span className="absolute inset-x-0 bottom-0 bg-black/70 py-0.5 text-center text-[11px] font-black tabular-nums text-white">
                  {designMark(g.spec.kind, g.spec.designs[i], t)}
                </span>
              )}
            </a>
          ))}
        </div>
        {g.spec && <SheetToggle spec={g.spec} name={`${order.code}-${g.folder}`} print />}

        {/* The production masters for this set, under the pictures
            they belong to. The customer's own tracking page shows the
            row above and nothing else; this half is the admin's, and
            it is the half that gets printed. */}
        {g.printUrls.length > 0 && (
          <div
            className="mt-2.5 rounded-xl border p-2.5"
            style={{
              borderColor: `color-mix(in srgb, ${PRINT_FILE_COLOR} 40%, transparent)`,
              background: `color-mix(in srgb, ${PRINT_FILE_COLOR} 6%, transparent)`,
            }}
          >
            <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1">
              <span
                className="inline-flex items-center gap-1.5 text-[11px] font-bold"
                style={{ color: PRINT_FILE_COLOR }}
              >
                <Printer size={12} />
                {t("dash.printFiles")}
              </span>
              <span className="text-[11px] font-semibold text-ink-3">
                {g.printUrls.length} {t("dash.itemsLabel")}
              </span>
              <button
                type="button"
                onClick={() =>
                  download(
                    keyFor(g.folder, "print"),
                    [g],
                    "print",
                    `${g.folder}-print`,
                  )
                }
                disabled={downloadingKey !== null}
                className="tap ms-auto inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:text-white disabled:opacity-60"
                style={{ borderColor: PRINT_FILE_COLOR, color: PRINT_FILE_COLOR }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = PRINT_FILE_COLOR;
                  e.currentTarget.style.color = "#fff";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = "";
                  e.currentTarget.style.color = PRINT_FILE_COLOR;
                }}
              >
                <Download size={12} />
                {downloadingKey === keyFor(g.folder, "print")
                  ? t("dash.downloading")
                  : t("dash.printDownloadGroup")}
              </button>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {g.printUrls.map((url, i) => (
                <a
                  key={`${url}-${i}`}
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tap relative aspect-square overflow-hidden rounded-lg border-2 transition hover:opacity-80"
                  style={{ borderColor: PRINT_FILE_COLOR }}
                >
                  <RetryImage
                    src={url}
                    alt=""
                    fill
                    sizes="72px"
                    className="object-cover"
                  />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* A catalogue set with no masters at all. Said once, where
            the admin is already looking for them, and it names where
            they go — a silent absence reads as "this product needs no
            print file", which is never true of a sticker. Custom
            requests are exempt: the buyer's upload IS the file. */}
        {g.printUrls.length === 0 && g.base.startsWith("product:") && (
          <p className="mt-2 text-[11px] font-semibold leading-snug text-ink-3">
            {t("dash.printMissing")}
          </p>
        )}
      </div>
  );

  /** A disc medal: made from what the customer wrote, so it is here whether or
   *  not there are pictures. Those are references, never the file to print. */
  const discRequest = (disc: DiscOrder, note: string | undefined, set: ArtworkGroup | undefined) => (
    <div className="space-y-3 p-3.5">
      <DiscCard
        disc={disc}
        action={<CopyName text={disc.title} />}
        picture={(url, label) => (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={label}
            className="absolute inset-0 transition hover:opacity-80"
          >
            <RetryImage src={url} alt="" fill sizes="80px" className="object-cover" />
          </a>
        )}
      />
      {note && (
        <div className="rounded-xl bg-surface-2 px-3 py-2.5">
          <p className="mb-0.5 text-[11px] font-bold text-ink-3">{t("special.disc.noteTitle")}</p>
          <ExpandableNote text={note} lines={4} className="text-[13px] text-ink" />
        </div>
      )}
      {set ? (
        <button
          type="button"
          onClick={() => download(keyFor(set.folder, "designs"), [set], "designs", set.folder)}
          disabled={downloadingKey !== null}
          className="tap inline-flex items-center gap-1.5 text-[11px] font-bold disabled:opacity-60"
          style={{ color: CUSTOM_ORDER_COLOR }}
        >
          <Download size={12} />
          {downloadingKey === keyFor(set.folder, "designs") ? t("dash.downloading") : t("dash.downloadReferences")}
        </button>
      ) : (
        <p className="text-[11px] font-semibold text-ink-3">{t("dash.discNoPictures")}</p>
      )}
    </div>
  );

  const content = (
    <div className="fixed inset-0 z-[70] grid place-items-center p-4">
      <div
        onClick={onClose}
        className="backdrop-in absolute inset-0 bg-black/55 backdrop-blur-[3px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={order.code}
        className="relative z-10 flex max-h-[90vh] w-full max-w-md animate-pop flex-col overflow-hidden rounded-3xl border border-line-2 bg-surface shadow-2xl"
      >
        <div className="h-1 shrink-0" style={{ background: accent }} />

        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-line-2 px-5 py-4">
          <div>
            <h2 className="flex flex-wrap items-center gap-2 text-base font-black text-ink">
              {t("dash.orderDetails")} · {order.code}
              {order.isCustom && (
                <span
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black text-white"
                  style={{ background: CUSTOM_ORDER_COLOR }}
                >
                  <Sparkles size={10} />
                  {t("custom.badge")}
                  {typeMeta && ` · ${lang === "ar" ? typeMeta.ar : typeMeta.en}`}
                </span>
              )}
            </h2>
            <span className="text-[11px] text-ink-3" dir="ltr">
              {order.date}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("aria.close")}
            className="tap grid h-9 w-9 place-items-center rounded-lg text-ink-2 transition hover:bg-surface-2"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Message the customer to confirm. First thing in the panel because
              for an order sitting in review it is the next thing to do. */}
          {confirmHref ? (
            <a
              href={confirmHref}
              target="_blank"
              rel="noopener noreferrer"
              className="tap flex w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white transition hover:opacity-90"
            >
              <Whatsapp size={17} />
              {t("dash.whatsappConfirm")}
            </a>
          ) : (
            <p className="rounded-xl bg-amber-500/10 px-3 py-2.5 text-center text-[11px] font-semibold text-amber-700">
              {t("dash.whatsappNoPhone")}
            </p>
          )}

          {/* Everything the admin needs to produce this order, split into the
              sets they work in: each custom kind on its own, each store category
              on its own, and one button for the lot. A set can be fetched
              without the others — the stickers usually get cut first. */}
          {(totalImages > 0 || requests.some((r) => r.kind === "disc")) && (
            <div className="space-y-2.5">
              {totalImages > 0 && (
                <>
                  <div>
                    <p className="text-xs font-bold text-ink-2">
                      {t("dash.artworkTitle")}
                      <span className="ms-1.5 font-semibold text-ink-3">({totalImages})</span>
                    </p>
                    {groups.length > 1 && (
                      <p className="mt-0.5 text-[11px] text-ink-3">{t("dash.artworkHint")}</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => download(keyFor("all", "both"), groups, "both", "images")}
                    disabled={downloadingKey !== null}
                    className="tap cta flex w-full items-center justify-center gap-2 rounded-xl border border-brand/40 bg-brand-soft px-4 py-2.5 text-sm font-bold text-brand transition hover:bg-brand hover:text-white disabled:opacity-60"
                  >
                    <Download size={16} />
                    {downloadingKey === keyFor("all", "both")
                      ? t("dash.downloading")
                      : `${t("dash.downloadEverything")} (${totalImages + totalPrint})`}
                  </button>

                  {/* The production masters for the whole order, on their own. The
                      button above already includes them, but this is the one the
                      admin actually reaches for: it is what goes to the cutter, and
                      it arrives without catalogue photos mixed in. */}
                  {totalPrint > 0 && (
                    <button
                      type="button"
                      onClick={() => download(keyFor("all", "print"), groups, "print", "print")}
                      disabled={downloadingKey !== null}
                      className="tap flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold transition hover:text-white disabled:opacity-60"
                      style={{
                        borderColor: `color-mix(in srgb, ${PRINT_FILE_COLOR} 45%, transparent)`,
                        background: `color-mix(in srgb, ${PRINT_FILE_COLOR} 8%, transparent)`,
                        color: PRINT_FILE_COLOR,
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = PRINT_FILE_COLOR;
                        e.currentTarget.style.color = "#fff";
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = `color-mix(in srgb, ${PRINT_FILE_COLOR} 8%, transparent)`;
                        e.currentTarget.style.color = PRINT_FILE_COLOR;
                      }}
                    >
                      <Printer size={16} />
                      {downloadingKey === keyFor("all", "print")
                        ? t("dash.downloading")
                        : `${t("dash.printDownloadAll")} (${totalPrint})`}
                    </button>
                  )}
                </>
              )}

              {requests.map((r, n) => {
                const sets = groups.filter((g) => g.request === n);
                const { disc } = r.lines[0].spec;
                if (sets.length === 0 && !disc) return null;
                const whole = `request-${n + 1}`;
                return (
                  <section
                    key={whole}
                    className="overflow-hidden rounded-2xl border-2"
                    style={{ borderColor: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 45%, transparent)` }}
                  >
                    <RequestHeader request={r} number={requests.length > 1 ? n + 1 : undefined} brief />
                    {disc ? (
                      discRequest(disc, r.note, sets[0])
                    ) : (
                      <div className="space-y-2.5 p-2.5">
                        {r.note && <ExpandableNote text={r.note} lines={3} className="px-1 text-[12px] text-ink-2" />}
                        {sets.map(artworkSet)}
                        {sets.length > 1 && (
                          <button
                            type="button"
                            onClick={() => download(keyFor(whole, "designs"), sets, "designs", whole)}
                            disabled={downloadingKey !== null}
                            className="tap cta flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-white transition disabled:opacity-60"
                            style={{ background: CUSTOM_ORDER_COLOR }}
                          >
                            <Download size={14} />
                            {downloadingKey === keyFor(whole, "designs") ? t("dash.downloading") : t("dash.downloadRequest")}
                          </button>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
              {groups.filter((g) => g.request === undefined).map(artworkSet)}

              {downloadError && (
                <p className="text-center text-[11px] font-semibold text-red-500">
                  {t("dash.downloadError")}
                </p>
              )}
            </div>
          )}

          {/* Full status control */}
          <div>
            <p className="mb-2 text-xs font-bold text-ink-2">{t("dash.setStatus")}</p>
            {/* Five statuses in a four-column grid left the last one alone on
                its own row. Two rows of clean thirds read better in the narrow
                detail panel than five squeezed columns, and it opens out on a
                wider screen. */}
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-5">
              {FLOW.map((s) => {
                const meta = statusStyle[s];
                const active = order.status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onSetStatus(s)}
                    aria-pressed={active}
                    className={`tap rounded-xl border px-1 py-2 text-[10px] font-bold transition ${
                      active ? "text-white" : "border-line bg-surface text-ink-2 hover:text-ink"
                    }`}
                    style={active ? { background: meta.color, borderColor: meta.color } : undefined}
                  >
                    {t(meta.key)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Admin cancellation — allowed at ANY status (the customer can only
              cancel while in review). Deletes the order and alerts Telegram. */}
          <div>
            <button
              type="button"
              onClick={cancelOrder}
              disabled={cancelling}
              className={`tap flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition disabled:opacity-60 ${
                confirmingCancel
                  ? "bg-red-500 text-white hover:opacity-90"
                  : "border border-red-500/30 text-red-500 hover:bg-red-500 hover:text-white"
              }`}
            >
              <Trash size={15} />
              {cancelling
                ? t("orders.cancelling")
                : confirmingCancel
                  ? t("dash.confirmDelete")
                  : t("dash.cancelOrder")}
            </button>
            <p className="mt-1.5 text-center text-[11px] text-ink-3">
              {confirmingCancel ? t("orders.cancelHint") : t("dash.cancelOrderHint")}
            </p>
            {cancelError && (
              <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-2 text-center text-xs font-semibold text-red-500">
                {t("orders.cancelError")}
              </p>
            )}
          </div>

          {/* Customer */}
          <div className="rounded-2xl border border-line-2 bg-surface-2/40 p-4">
            <p className="mb-2 text-xs font-bold text-ink-2">{t("dash.customerInfo")}</p>
            <p className="text-sm font-extrabold text-ink">{order.customer}</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-ink-2">
              <Phone size={13} className="shrink-0 text-brand" />
              <a
                href={`tel:${order.phone.replace(/\s/g, "")}`}
                dir="ltr"
                className="tap font-semibold hover:text-brand"
              >
                {order.phone}
              </a>
            </p>
            {order.phone2 && (
              <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-2">
                <Phone size={13} className="shrink-0 text-ink-3" />
                <a
                  href={`tel:${order.phone2.replace(/\s/g, "")}`}
                  dir="ltr"
                  className="tap font-semibold hover:text-brand"
                >
                  {order.phone2}
                </a>
                <span className="text-[11px] text-ink-3">({t("checkout.phone2Short")})</span>
              </p>
            )}
            {(order.provinceCode || order.addressLine) && (
              <p className="mt-1 flex items-start gap-1.5 text-[13px] text-ink-2">
                <MapPin size={13} className="mt-0.5 shrink-0 text-brand" />
                <span>
                  {order.provinceCode ? t(provinceLabelKey(order.provinceCode)) : ""}
                  {order.provinceCode && order.addressLine ? " · " : ""}
                  {order.addressLine ?? ""}
                </span>
              </p>
            )}
            {/* The customer's own note on the whole order. Clamped rather than
                run out in full: it sits directly above the item list, and a long
                one used to push every product the order is actually for below
                the fold of the modal. */}
            {order.notes && (
              <ExpandableNote
                text={order.notes}
                lines={3}
                className="mt-2 text-[12px] text-ink-3"
              />
            )}
          </div>

          {/* Items: the special requests, then what came off the shelf */}
          <ul className="space-y-2">
            {requests.map((r, n) => (
              <li
                key={r.key}
                className="overflow-hidden rounded-xl border"
                style={{ borderColor: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 40%, transparent)` }}
              >
                <RequestHeader request={r} number={requests.length > 1 ? n + 1 : undefined} />
              </li>
            ))}
            {requests.length > 0 && lines.length > 0 && (
              <li className="pt-1 text-[11px] font-bold text-ink-3">{t("orders.shopItems")}</li>
            )}
            {lines.map(({ item: it, replicas, total }, i) => {
              const itemName = lang === "ar" ? it.nameAr : it.nameEn;
              const variant = lang === "ar" ? it.itemNameAr : it.itemNameEn;
              /**
               * COPIES — how many of this the shop has to make. The one number
               * on the row that costs money to misread.
               *
               * For a catalogue line that is `qty`: the shopper pressed + until
               * it said 3, so make 3. For a custom request it is NOT `qty` —
               * there `qty` counts uploaded artwork, so sixteen means sixteen
               * different designs printed once each, and the copies are how
               * many times that whole request was ordered (almost always one).
               *
               * Marking a sixteen-design request "×16" told the admin to print
               * ninety-six stickers. Pieces get counted; only copies multiply.
               *
               * Every line reads the same way — "1 قطعة ×3" — whichever kind it
               * is, so the admin never has to work out which number a row is
               * showing them. A catalogue line is one design ordered `qty`
               * times; a custom request is `qty` designs ordered `replicas`
               * times. Same two slots, same two meanings, always in that order.
               */
              const custom = qtyMeaning(it) === "pieces";
              const pieces = custom ? it.qty : 1;
              const copies = custom ? replicas : it.qty;
              const multiple = copies > 1;
              return (
                <li
                  key={i}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] ${
                    multiple ? "border-brand/40 bg-brand-soft/60" : "border-line-2"
                  }`}
                >
                  {/* The design to print, so the admin sees it without opening
                      links. A manual line has no artwork by definition, so it
                      gets the manual mark rather than a generic package box. */}
                  <span className="relative shrink-0">
                    {itemImage(it) ? (
                      <span className="relative block h-10 w-10 overflow-hidden rounded-lg border border-line-2">
                        <RetryImage
                          src={itemImage(it)!}
                          alt=""
                          fill
                          sizes="40px"
                          className="object-cover"
                        />
                      </span>
                    ) : it.customKind === "manual" ? (
                      <span
                        className="grid h-10 w-10 place-items-center rounded-lg text-white"
                        style={{ background: MANUAL_ORDER_COLOR }}
                      >
                        <Tag size={16} />
                      </span>
                    ) : (
                      <span className="grid h-10 w-10 place-items-center rounded-lg border border-line-2 bg-surface-2 text-ink-3">
                        <Package size={16} />
                      </span>
                    )}
                    {/* On the corner of the artwork, the way a cart badge sits
                        on a cart: the admin looks at the picture to know what to
                        make, so the count has to be where the looking happens.
                        aria-hidden — the pill below says the same thing in the
                        reading order. */}
                    {multiple && (
                      <span
                        aria-hidden
                        className="absolute -top-1.5 -start-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[10px] font-black text-white ring-2 ring-surface"
                      >
                        ×{copies}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 font-bold text-ink">
                      {itemName}
                      {variant && <span className="font-semibold text-ink-3"> — {variant}</span>}
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-3">
                      {/* WHAT it is: distinct pieces on this line — violet, and
                          never written with a ×. It is a count, not a
                          multiplier, and the two were indistinguishable while
                          both read "×16". Violet because nothing else in this
                          row uses it (sky is waterproof, emerald is free,
                          indigo is manual-priced), so the two numbers can never
                          be mistaken for each other at a glance. */}
                      <span
                        title={t("dash.piecesTitle")}
                        className="rounded-md bg-violet-500/12 px-2 py-0.5 text-[12px] font-black tabular-nums text-violet-600"
                      >
                        {pieces} {t("dash.piecesChip")}
                      </span>
                      {/* HOW MANY of it to make. The only number on the row that
                          is ever brand-red, so red on this row always means the
                          same thing. Absent at one copy: the ordinary case must
                          not compete with the case that needs acting on. */}
                      {multiple && (
                        <span
                          title={t("dash.copiesTitle")}
                          className="rounded-md bg-brand px-2 py-0.5 text-[12px] font-black tabular-nums text-white"
                        >
                          ×{copies}
                        </span>
                      )}
                      {it.freeQty > 0 && (
                        <span className="font-bold text-emerald-600">
                          ({it.freeQty} {t("cart.free")})
                        </span>
                      )}
                      {/* Waterproof as a filled pill, regular as an outlined
                          one, and nothing for a brooch: two sticker lines that
                          differ only in finish must not look the same. */}
                      <SizeChip size={it.size} />
                      <FinishChip finish={orderItemFinish(it, getProduct(it.productId))} />
                      {/* Why this line's total isn't unit × qty — without it the
                          arithmetic on screen looks wrong. */}
                      {it.manualTotal != null && (
                        <span
                          className="inline-flex items-center gap-0.5 font-bold"
                          style={{ color: MANUAL_ORDER_COLOR }}
                        >
                          <Tag size={10} /> {t("dash.manualPriced")}
                        </span>
                      )}
                    </span>
                    {/* Its own line, below the chips rather than sharing them.
                        A note is the one thing on this row that carries
                        instructions — how to cut, which colour, what to write —
                        and squeezed in beside "×1" it got the leftover width,
                        which on a phone is a few words and an ellipsis. */}
                    {it.note && (
                      <ExpandableNote text={it.note} className="mt-1 text-[11px] text-ink-3" />
                    )}
                  </span>
                  {it.customImageUrl && (
                    <a
                      href={it.customImageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={t("custom.imagesLabel")}
                      className="tap cta grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand transition hover:bg-brand hover:text-white"
                    >
                      <Photo size={14} />
                    </a>
                  )}
                  <span className="shrink-0 font-bold text-ink-2">
                    {formatPrice(total, lang)}
                  </span>
                </li>
              );
            })}
          </ul>

          {/* Money breakdown — itemized: products − discount + delivery, with
              the total computed here so it always matches the parts. */}
          <div className="space-y-1.5 rounded-2xl border border-line-2 p-4 text-sm">
            <div className="flex items-center justify-between text-ink-2">
              <span>{t("cart.subtotal")}</span>
              <span className="font-semibold text-ink">{formatPrice(order.subtotal, lang)}</span>
            </div>
            <div
              className={`flex items-center justify-between ${
                order.discountTotal > 0 ? "text-emerald-600" : "text-ink-2"
              }`}
            >
              <span className={order.discountTotal > 0 ? "text-xs font-bold" : undefined}>
                {t("cart.discount")}
                {order.discountTotal > 0 && order.offerNote ? ` · ${order.offerNote}` : ""}
              </span>
              <span className="font-bold">
                {order.discountTotal > 0
                  ? `-${formatPrice(order.discountTotal, lang)}`
                  : formatPrice(0, lang)}
              </span>
            </div>
            <div className="flex items-center justify-between text-ink-2">
              <span>{t("cart.delivery")}</span>
              <span className="font-semibold text-ink">
                {order.deliveryFee > 0
                  ? formatPrice(order.deliveryFee, lang)
                  : t("cart.freeDelivery")}
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-line-2 pt-2">
              <span className="font-black text-ink">{t("cart.total")}</span>
              <span className="text-base font-black text-brand">
                {formatPrice(
                  Math.max(order.subtotal - order.discountTotal, 0) + order.deliveryFee,
                  lang,
                )}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") return null;
  return createPortal(content, document.body);
}
