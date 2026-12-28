"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { Field } from "@/components/dashboard/editor-dialog";
import { ConfirmButton, ListMore, revealedRow, useCollapsible } from "@/components/dashboard/list-controls";
import { BellRow } from "@/components/layout/bell-row";
import { Megaphone, Search, Undo, X } from "@/components/icons";
import {
  pushNotificationAction,
  recallNotificationAction,
  searchRecipientsAction,
  sendNotificationAction,
} from "@/lib/actions/notifications";
import {
  NOTIFICATION_BODY_MAX,
  NOTIFICATION_TITLE_MAX,
  type Recipient,
  type SentNotification,
} from "@/lib/notifications";
import { sectionHref } from "@/lib/sections";
import type { DictKey } from "@/lib/i18n";

const EMPTY = { titleAr: "", titleEn: "", bodyAr: "", bodyEn: "", link: "" };

/** Find one account by name or phone, and hold on to the one that was picked. */
function RecipientPicker({ value, onChange }: { value: Recipient | null; onChange: (r: Recipient | null) => void }) {
  const { t } = useCatalog();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; people: Recipient[] } | null>(null);
  const wanted = useDeferredValue(query.trim());

  // A short pause after the last key, so a name isn't looked up letter by letter.
  useEffect(() => {
    if (wanted.length < 2) return;
    let gone = false;
    const id = window.setTimeout(async () => {
      const people = await searchRecipientsAction(wanted).catch(() => []);
      if (!gone) setResult({ query: wanted, people });
    }, 350);
    return () => {
      gone = true;
      window.clearTimeout(id);
    };
  }, [wanted]);

  if (value) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-brand bg-brand-soft py-1.5 pe-1.5 ps-4">
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-bold text-ink">{value.name || t("dash.customerUnnamed")}</span>
          {value.phone && <span dir="ltr" className="block truncate text-start text-[11px] font-semibold text-ink-3 rtl:text-end">{value.phone}</span>}
        </span>
        <button
          type="button"
          onClick={() => onChange(null)}
          aria-label={t("dash.notif.change")}
          className="tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-3 transition hover:bg-surface hover:text-ink"
        >
          <X size={16} />
        </button>
      </div>
    );
  }

  const people = wanted.length >= 2 && result ? result.people : [];
  return (
    <div>
      <label className="relative block">
        <span className="sr-only">{t("dash.notif.search")}</span>
        <span className="pointer-events-none absolute inset-y-0 start-3.5 grid place-items-center text-ink-3">
          <Search size={16} />
        </span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("dash.notif.search")}
          autoComplete="off"
          className="dash-input ps-10"
        />
      </label>
      {people.length > 0 && (
        <ul className="mt-2 divide-y divide-line-2 overflow-hidden rounded-xl border border-line-2">
          {people.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onChange(p)}
                className="tap-soft flex w-full items-center justify-between gap-3 px-4 py-3 text-start transition hover:bg-surface-2"
              >
                <span className="min-w-0 truncate text-[13px] font-bold text-ink">{p.name || t("dash.customerUnnamed")}</span>
                <span dir="ltr" className="shrink-0 text-[11px] font-semibold text-ink-3">{p.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {result?.query === wanted && wanted.length >= 2 && people.length === 0 && (
        <p role="status" className="mt-2 text-[11px] font-semibold text-ink-3">{t("dash.notif.noMatch")}</p>
      )}
    </div>
  );
}

/**
 * Dashboard → Notifications: write a message, see it as the customer will, and
 * send it to one of them or to everyone. What was sent stays listed, and can be
 * taken back out of the bells it went to.
 */
export function NotificationsView({
  initial,
  missing,
  phones,
  recipient,
}: {
  initial: SentNotification[];
  /** docs/sections-and-notifications.sql hasn't been run */
  missing: boolean;
  /** devices that turned notifications on; null before docs/00-RUN-THIS.sql */
  phones: number | null;
  /** arrived from a customer's row, to write to them */
  recipient: Recipient | null;
}) {
  const { t, lang, categories } = useCatalog();
  const [audience, setAudience] = useState<"all" | "one">(recipient ? "one" : "all");
  const [to, setTo] = useState<Recipient | null>(recipient);
  const [form, setForm] = useState(EMPTY);
  const [sent, setSent] = useState(initial);
  const [error, setError] = useState<DictKey | null>(null);
  /** just sent, and how many phones it reached */
  const [justSent, setJustSent] = useState<number | null>(null);
  /** the message on its way to phones, how many have it, and where it stopped */
  const [going, setGoing] = useState<{ id: string; reached: number; stoppedAt?: string | null } | null>(null);
  const [pending, startTransition] = useTransition();
  const onItsWay = going !== null && going.stoppedAt === undefined;
  const historyRef = useRef<HTMLElement>(null);
  const list = useCollapsible(sent, historyRef);

  const set = (patch: Partial<typeof EMPTY>) => {
    setError(null);
    setJustSent(null);
    setForm((f) => ({ ...f, ...patch }));
  };

  const links = useMemo(
    () => [
      { href: "", label: t("dash.notif.linkNone") },
      { href: "/store?sort=newest", label: t("dash.notif.linkNew") },
      { href: "/store", label: t("nav.store") },
      { href: "/special", label: t("special.page.title") },
      { href: "/orders", label: t("nav.orders") },
      ...categories.map((c) => ({ href: sectionHref(c.code), label: lang === "ar" ? c.nameAr : c.nameEn || c.nameAr })),
    ],
    [categories, lang, t],
  );

  const missingPart: DictKey | null = !form.titleAr.trim()
    ? "dash.notif.needTitle"
    : audience === "one" && !to
      ? "dash.notif.needTarget"
      : null;

  /** On to the phones, a batch at a time; true once every one has been tried. */
  async function sendToPhones(id: string, from: string | null, already: number): Promise<number | null> {
    let reached = already;
    let after = from;
    setGoing({ id, reached });
    do {
      const step = await pushNotificationAction(id, after).catch(() => null);
      if (!step) {
        setGoing({ id, reached, stoppedAt: after });
        return null;
      }
      reached += step.sent;
      after = step.next;
      setGoing({ id, reached });
    } while (after);
    setGoing(null);
    return reached;
  }

  async function finish(id: string, from: string | null, already: number) {
    const reached = await sendToPhones(id, from, already);
    if (reached !== null) setJustSent(reached);
  }

  function send() {
    if (missingPart) return setError(missingPart);
    setError(null);
    startTransition(async () => {
      const res = await sendNotificationAction({ ...form, userId: audience === "one" ? to!.id : null });
      if (!res.ok) {
        setError(res.error === "migration_missing" ? "dash.migrationSections" : "dash.notif.failed");
        return;
      }
      setSent((prev) => [res.sent, ...prev]);
      setForm(EMPTY);
      setJustSent(0);
      if (phones) void finish(res.sent.message.id, null, 0);
    });
  }

  function recall(id: string) {
    const before = sent;
    setError(null);
    setSent(sent.filter((s) => s.message.id !== id));
    startTransition(async () => {
      const res = await recallNotificationAction(id);
      if (!res.ok) {
        setSent(before);
        setError("dash.saveFailed");
      }
    });
  }

  // Any fixed time does: the preview was written "now".
  const at = "2026-01-01T00:00:00.000Z";
  const preview = { id: "preview", at, ...form, titleAr: form.titleAr || t("dash.notif.titleAr"), link: "" };

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-start">
      <section className="rounded-2xl border border-line-2 bg-surface p-5 card-shadow">
        <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink">
          <Megaphone size={16} className="text-brand" />
          {t("dash.notif.new")}
        </h2>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-3">{t("dash.notif.hint")}</p>
        {missing && (
          <p role="alert" className="mt-4 rounded-xl bg-amber-500/10 px-4 py-3 text-xs font-bold leading-relaxed text-amber-700 dark:text-amber-400">
            {t("dash.sections.missing")}
          </p>
        )}

        <div className="mt-5 space-y-4">
          <fieldset>
            <legend className="mb-2 text-xs font-bold text-ink-2">{t("dash.notif.to")}</legend>
            <div className="grid grid-cols-2 gap-1 rounded-2xl bg-surface-2 p-1">
              {(["all", "one"] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  aria-pressed={audience === a}
                  onClick={() => {
                    setAudience(a);
                    setError(null);
                  }}
                  className={`tap rounded-xl py-2.5 text-[13px] font-bold transition ${
                    audience === a ? "bg-surface text-brand card-shadow" : "text-ink-2 hover:text-ink"
                  }`}
                >
                  {t(a === "all" ? "dash.notif.everyone" : "dash.notif.one")}
                </button>
              ))}
            </div>
            {audience === "one" && (
              <div className="mt-2.5">
                <RecipientPicker
                  value={to}
                  onChange={(r) => {
                    setTo(r);
                    setError(null);
                  }}
                />
              </div>
            )}
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("dash.notif.titleAr")}>
              <input value={form.titleAr} onChange={(e) => set({ titleAr: e.target.value })} maxLength={NOTIFICATION_TITLE_MAX} dir="rtl" className="dash-input" />
            </Field>
            <Field label={t("dash.notif.titleEn")}>
              <input value={form.titleEn} onChange={(e) => set({ titleEn: e.target.value })} maxLength={NOTIFICATION_TITLE_MAX} dir="ltr" className="dash-input" />
            </Field>
            <Field label={t("dash.notif.bodyAr")}>
              <textarea value={form.bodyAr} onChange={(e) => set({ bodyAr: e.target.value })} maxLength={NOTIFICATION_BODY_MAX} rows={4} dir="rtl" className="dash-input h-auto resize-none py-2.5 leading-relaxed" />
            </Field>
            <Field label={t("dash.notif.bodyEn")}>
              <textarea value={form.bodyEn} onChange={(e) => set({ bodyEn: e.target.value })} maxLength={NOTIFICATION_BODY_MAX} rows={4} dir="ltr" className="dash-input h-auto resize-none py-2.5 leading-relaxed" />
            </Field>
          </div>

          <Field label={t("dash.notif.link")}>
            <select value={form.link} onChange={(e) => set({ link: e.target.value })} className="dash-input">
              {links.map((l) => (
                <option key={l.href} value={l.href}>
                  {l.label}
                </option>
              ))}
            </select>
          </Field>

          {error && (
            <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
              {t(error)}
            </p>
          )}
          {onItsWay ? (
            <p role="status" className="rounded-xl bg-surface-2 px-3 py-2 text-xs font-bold tabular-nums text-ink-2">
              {t("dash.notif.pushing").replace("{n}", String(going.reached))}
            </p>
          ) : going ? (
            <div role="alert" className="flex items-center gap-3 rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-bold leading-relaxed text-amber-700 dark:text-amber-400">
              <span className="flex-1">{t("dash.notif.pushStopped").replace("{n}", String(going.reached))}</span>
              <button
                type="button"
                onClick={() => void finish(going.id, going.stoppedAt ?? null, going.reached)}
                className="tap shrink-0 rounded-lg bg-surface px-3 py-2 text-ink transition hover:text-brand"
              >
                {t("dash.notif.pushResume")}
              </button>
            </div>
          ) : (
            justSent !== null && (
              <p role="status" className="rounded-xl bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {justSent > 0 ? t("dash.notif.pushed").replace("{n}", String(justSent)) : t("dash.notif.sent")}
              </p>
            )
          )}
          <SendButton confirm={audience === "all" && !missingPart} disabled={pending || missing || onItsWay} onSend={send} />
          {phones !== null && (
            <p className="text-center text-[11px] font-semibold leading-relaxed text-ink-3">
              {t("dash.notif.phones").replace("{n}", String(phones))}
            </p>
          )}
        </div>
      </section>

      <div className="space-y-5">
        <section className="overflow-hidden rounded-2xl border border-line-2 bg-surface card-shadow">
          <h2 className="border-b border-line-2 px-5 py-4 text-sm font-extrabold text-ink">{t("dash.notif.preview")}</h2>
          <BellRow item={{ kind: "message", key: "preview", at, unread: true, message: preview }} now={at} />
        </section>

        <section ref={historyRef} className="scroll-mt-24 rounded-2xl border border-line-2 bg-surface card-shadow">
          <h2 className="border-b border-line-2 px-5 py-4 text-sm font-extrabold text-ink">{t("dash.notif.history")}</h2>
          {sent.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs font-semibold text-ink-3">{t("dash.notif.historyEmpty")}</p>
          ) : (
            <ul className="divide-y divide-line-2">
              {list.visible.map(({ message, to: who }, i) => {
                const row = revealedRow(list, i);
                const body = lang === "ar" ? message.bodyAr : message.bodyEn || message.bodyAr;
                return (
                  <li key={message.id} className={`px-5 py-4 ${row.className ?? ""}`} style={row.style}>
                    <p className="text-[13px] font-bold text-ink">
                      <bdi>{lang === "ar" ? message.titleAr : message.titleEn || message.titleAr}</bdi>
                    </p>
                    {body && (
                      <p className="mt-0.5 line-clamp-2 whitespace-pre-line text-xs leading-relaxed text-ink-2">
                        <bdi>{body}</bdi>
                      </p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-ink-3">
                        {who ? who.name || t("dash.customerUnnamed") : t("dash.notif.everyone")}
                        {lang === "ar" ? "، " : ", "}
                        {new Date(message.at).toLocaleDateString(lang === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", { day: "numeric", month: "long" })}
                      </p>
                      <ConfirmButton
                        icon={<Undo size={14} />}
                        label={t("dash.notif.recall")}
                        confirmLabel={t("dash.notif.recallConfirm")}
                        disabled={pending}
                        onConfirm={() => recall(message.id)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <ListMore c={list} showAll={t("list.showAll")} collapseLabel={t("list.collapse")} />
        </section>
      </div>
    </div>
  );
}

/** One tap for one customer; everyone takes a second, because it can't be
 *  unseen by the people who have already opened it. */
function SendButton({ confirm, disabled, onSend }: { confirm: boolean; disabled: boolean; onSend: () => void }) {
  const { t } = useCatalog();
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const id = window.setTimeout(() => setArmed(false), 3500);
    return () => window.clearTimeout(id);
  }, [armed]);
  const confirming = confirm && armed;

  return (
    <button
      type="button"
      disabled={disabled}
      onBlur={() => setArmed(false)}
      onClick={() => {
        if (confirm && !armed) {
          setArmed(true);
          return;
        }
        setArmed(false);
        onSend();
      }}
      className={`tap cta w-full rounded-2xl py-3.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
        confirming ? "bg-ink text-surface" : "bg-brand text-white"
      }`}
    >
      {t(confirming ? "dash.notif.sendConfirm" : "dash.notif.send")}
    </button>
  );
}
