"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { StatusPill } from "@/components/ui/status-pill";
import { ChevronDown, Megaphone, Phone, Search, Sparkles, Whatsapp, X } from "@/components/icons";
import { usePaginatedList } from "@/lib/hooks/use-paginated-list";
import { loadMoreCustomersAction } from "@/lib/actions/dashboard";
import { toWhatsappNumber } from "@/lib/contact";
import type { DashboardCustomer } from "@/lib/data/dashboard";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { provinceLabelKey } from "@/lib/provinces";

const PALETTE = ["#0ea5a4", "#8b5cf6", "#f59e0b", "#22c55e", "#e8321a", "#0284c7", "#e91e8c", "#16a34a"];

/**
 * Everyone with an account, most recently active first. A row says who they are
 * and what they are worth to the shop; opened, it has the rest: numbers,
 * address, latest orders, and the ways to reach them.
 */
export function CustomersView({
  initialCustomers,
  initialHasMore,
}: {
  initialCustomers: DashboardCustomer[];
  initialHasMore: boolean;
}) {
  const { t } = useCatalog();
  const [typed, setTyped] = useState("");
  /** what the list below answers; null = everyone */
  const [found, setFound] = useState<{ search: string; customers: DashboardCustomer[]; hasMore: boolean } | null>(null);
  const [searching, setSearching] = useState(false);
  const latest = useRef("");

  // A pause in typing asks the server; only the last question's answer counts.
  useEffect(() => {
    const search = typed.trim();
    latest.current = search;
    if (!search) return;
    const id = window.setTimeout(async () => {
      setSearching(true);
      const page = await loadMoreCustomersAction(0, search).catch(() => null);
      if (latest.current !== search) return;
      setSearching(false);
      if (page) setFound({ search, ...page });
    }, 350);
    return () => window.clearTimeout(id);
  }, [typed]);

  const showing = typed.trim() ? found : null;

  return (
    <section className="rounded-2xl border border-line-2 bg-surface card-shadow">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-2 p-5">
        <h2 className="text-sm font-extrabold text-ink">{t("dash.customers")}</h2>
        <div className="relative w-full sm:w-72">
          <span className="pointer-events-none absolute inset-y-0 start-3 grid place-items-center text-ink-3">
            <Search size={16} />
          </span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={t("dash.clients.search")}
            aria-label={t("dash.clients.search")}
            className="dash-input h-10 ps-9 pe-9"
          />
          {typed && (
            <button
              type="button"
              onClick={() => setTyped("")}
              aria-label={t("aria.close")}
              className="tap absolute inset-y-0 end-3 grid place-items-center text-ink-3 hover:text-brand"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      <div className={`transition-opacity ${searching ? "opacity-55" : ""}`}>
        {showing ? (
          <CustomerList
            key={showing.search}
            search={showing.search}
            customers={showing.customers}
            hasMore={showing.hasMore}
            empty={t("dash.clients.none")}
          />
        ) : (
          <CustomerList search="" customers={initialCustomers} hasMore={initialHasMore} empty={t("dash.empty")} />
        )}
      </div>
    </section>
  );
}

function CustomerList({
  search,
  customers: initial,
  hasMore: initialMore,
  empty,
}: {
  search: string;
  customers: DashboardCustomer[];
  hasMore: boolean;
  empty: string;
}) {
  const { t } = useCatalog();
  const [open, setOpen] = useState<string | null>(null);
  const {
    items: customers,
    hasMore,
    sentinelRef,
  } = usePaginatedList(initial, initialMore, async (offset) => {
    const page = await loadMoreCustomersAction(offset, search);
    return { items: page.customers, hasMore: page.hasMore };
  });

  return (
    <>
      {customers.length === 0 ? (
        <p className="p-8 text-center text-sm text-ink-3">{empty}</p>
      ) : (
        <ul className="divide-y divide-line-2">
          {customers.map((c, i) => (
            <CustomerRow
              key={c.id}
              customer={c}
              color={PALETTE[i % PALETTE.length]}
              open={open === c.id}
              onToggle={() => setOpen((v) => (v === c.id ? null : c.id))}
            />
          ))}
        </ul>
      )}
      <div ref={sentinelRef} className="p-4 text-center text-xs font-semibold text-ink-3">
        {customers.length > 0 && (hasMore ? t("dash.loadingMore") : t("dash.allLoaded"))}
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-semibold text-ink-3">{label}</dt>
      <dd className="mt-0.5 break-words text-[13px] font-bold text-ink">{children}</dd>
    </div>
  );
}

const REACH =
  "tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink-2 transition hover:border-brand hover:bg-brand-soft hover:text-brand";

function CustomerRow({
  customer: c,
  color,
  open,
  onToggle,
}: {
  customer: DashboardCustomer;
  color: string;
  open: boolean;
  onToggle: () => void;
}) {
  const { t, lang } = useCatalog();
  const name = c.name || t("dash.customerUnnamed");
  const province = c.provinceCode ? t(provinceLabelKey(c.provinceCode)) : null;
  const whatsapp = c.phone ? toWhatsappNumber(c.phone) : null;
  const last = c.recent[0];

  return (
    <li>
      <button type="button" onClick={onToggle} aria-expanded={open} className="tap-soft flex w-full items-center gap-3 p-4 text-start sm:px-5">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-sm font-black text-white" style={{ background: color }}>
          {[...name][0]}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-bold text-ink">{name}</span>
          <span className="mt-0.5 block truncate text-[11px] font-semibold text-ink-3">
            {province}
            {province && c.joined && " · "}
            {c.joined && (
              <>
                {t("dash.clients.joined")} <bdi dir="ltr">{c.joined}</bdi>
              </>
            )}
          </span>
          {c.orders > 0 && (
            <span className="mt-0.5 block text-[11px] font-bold tabular-nums text-ink-2">
              {t("dash.clients.orders").replace("{n}", String(c.orders))} · {formatPrice(c.spent, lang)}
            </span>
          )}
        </span>
        {c.status ? (
          <StatusPill status={c.status} />
        ) : (
          <span className="text-[11px] font-semibold text-ink-3">{t("dash.customerNoOrders")}</span>
        )}
        <ChevronDown size={16} className={`shrink-0 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="animate-settle space-y-4 bg-surface-2/40 p-4 sm:px-5">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-4">
            {c.phone && (
              <Fact label={t("dash.clients.phone")}>
                <span dir="ltr">{c.phone}</span>
              </Fact>
            )}
            {c.phone2 && (
              <Fact label={t("dash.clients.phone2")}>
                <span dir="ltr">{c.phone2}</span>
              </Fact>
            )}
            {c.orders > 0 && (
              <>
                <Fact label={t("dash.clients.spent")}>{formatPrice(c.spent, lang)}</Fact>
                <Fact label={t("dash.clients.average")}>{formatPrice(Math.round(c.spent / c.orders), lang)}</Fact>
              </>
            )}
            {last && <Fact label={t("dash.clients.lastOrder")}>{last.date}</Fact>}
            {c.customOrders > 0 && <Fact label={t("dash.clients.custom")}>{c.customOrders}</Fact>}
            {c.address && <Fact label={t("dash.clients.address")}>{c.address}</Fact>}
          </dl>

          {c.recent.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-semibold text-ink-3">{t("dash.clients.recent")}</p>
              <ul className="divide-y divide-line-2 rounded-xl border border-line-2 bg-surface">
                {c.recent.map((o) => (
                  <li key={o.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3.5 py-2.5 text-[12px]">
                    <b className="text-ink">{o.code}</b>
                    {o.custom && <Sparkles size={13} style={{ color: CUSTOM_ORDER_COLOR }} aria-label={t("custom.badge")} />}
                    <span className="tabular-nums text-ink-3">{o.date}</span>
                    <span className="ms-auto font-bold tabular-nums text-ink-2">{formatPrice(o.total, lang)}</span>
                    <StatusPill status={o.status} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            {whatsapp && (
              <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer" className={REACH}>
                <Whatsapp size={15} />
                {t("dash.clients.whatsapp")}
              </a>
            )}
            {c.phone && (
              <a href={`tel:${c.phone.replace(/\s/g, "")}`} className={REACH}>
                <Phone size={15} />
                {t("dash.call")}
              </a>
            )}
            <Link href={`/dashboard/notifications?to=${c.id}`} className={REACH}>
              <Megaphone size={15} />
              {t("dash.notif.write")}
            </Link>
          </div>
        </div>
      )}
    </li>
  );
}
