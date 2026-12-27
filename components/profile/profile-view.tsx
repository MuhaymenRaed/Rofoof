"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { useStore } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { OrderTracker } from "@/components/ui/order-tracker";
import { StatusPill } from "@/components/ui/status-pill";
import { Pencil } from "@/components/dashboard/dash-icons";
import { Bag, ChevronEnd, Globe, Grid, Heart, LogOut, MapPin, Moon, Phone, Sparkles } from "@/components/icons";
import { updateProfileAction } from "@/lib/actions/profile";
import { isValidOptionalPhone, isValidPhone, sanitizePhoneInput } from "@/lib/contact";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { provinceCodes, provinceLabelKey } from "@/lib/provinces";
import type { ProfilePageData } from "@/lib/data/profile";

/** The customer's page: their card, their last order, their details. */
export function ProfileView({
  name,
  email,
  isAdmin,
  profile,
}: {
  name: string;
  email: string;
  isAdmin: boolean;
  profile: ProfilePageData;
}) {
  const { t, toggleLang, wishlist } = useStore();
  const { signOut } = useAuth();
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);

  async function leave() {
    setLeaving(true);
    await signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <h1 className="sr-only">{t("profile.title")}</h1>
      <div className="grid gap-5 lg:grid-cols-[19rem_1fr] lg:items-start">
        <div className="stagger space-y-5">
          <MemberCard name={name} email={email} isAdmin={isAdmin} since={profile.memberSince} />

          <section className="overflow-hidden rounded-2xl border border-line-2 bg-surface card-shadow">
            <h2 className="px-4 pb-1 pt-4 text-[13px] font-extrabold text-ink">{t("profile.settings")}</h2>
            <div className="divide-y divide-line-2 px-4">
              <Setting icon={<Globe size={17} />} label={t("profile.language")}>
                <button
                  type="button"
                  onClick={toggleLang}
                  className="tap rounded-full border border-line bg-surface-2 px-3.5 py-1.5 text-[11px] font-bold text-ink-2 transition hover:border-brand hover:text-brand"
                >
                  {t("toggle.lang")}
                </button>
              </Setting>
              <Setting icon={<Moon size={17} />} label={t("profile.appearance")}>
                <ThemeToggle />
              </Setting>
            </div>
            <button
              type="button"
              onClick={leave}
              disabled={leaving}
              className="tap flex w-full items-center gap-3 border-t border-line-2 px-4 py-3.5 text-start text-[13px] font-bold text-red-500 transition hover:bg-red-500/8 disabled:opacity-60"
            >
              <LogOut size={17} className="ltr:-scale-x-100" />
              {t("auth.logout")}
            </button>
          </section>
        </div>

        <div className="stagger space-y-5">
          <nav aria-label={t("profile.title")} className={`grid gap-3 ${isAdmin ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"}`}>
            <Shortcut href="/orders" icon={<Bag size={19} />} label={t("profile.myOrders")} count={profile.orders} />
            <Shortcut href="/favorites" icon={<Heart size={19} />} label={t("profile.myFavorites")} count={wishlist.length} />
            <Shortcut href="/special" icon={<Sparkles size={19} />} label={t("nav.special")} color={CUSTOM_ORDER_COLOR} />
            {isAdmin && <Shortcut href="/dashboard" icon={<Grid size={19} />} label={t("nav.dashboard")} />}
          </nav>

          <LatestOrder latest={profile.latest} active={profile.activeOrders} />
          <Details name={name} profile={profile} />
        </div>
      </div>
    </div>
  );
}

/** Who they are, as the shop's own membership card: shelves, and the mascot. */
function MemberCard({ name, email, isAdmin, since }: { name: string; email: string; isAdmin: boolean; since: string }) {
  const { t, lang } = useStore();
  return (
    <section className="member-card relative isolate overflow-hidden rounded-3xl p-5 text-white card-shadow-lg">
      <Image
        src="/logo.png"
        alt=""
        width={150}
        height={150}
        loading="eager"
        className="pointer-events-none absolute -bottom-6 -end-5 -z-10 h-36 w-36 object-contain opacity-25 brightness-0 invert"
      />
      <div className="flex items-start justify-between gap-3">
        <span className="text-lg font-black">{t("brand.name")}</span>
        <span className="rounded-full bg-white/18 px-3 py-1 text-[11px] font-bold">
          {isAdmin ? t("auth.role.admin") : t("profile.memberBadge")}
        </span>
      </div>
      <p className="mt-10 truncate text-2xl font-black leading-snug">{name}</p>
      <p dir="ltr" className="truncate text-start text-[12px] font-medium text-white/80 rtl:text-end">
        {email}
      </p>
      <p className="mt-4 text-[12px] font-semibold text-white/80">
        {t("profile.memberSince")}{" "}
        <span className="font-bold text-white" suppressHydrationWarning>
          {new Date(`${since}T12:00:00Z`).toLocaleDateString(lang === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", {
            year: "numeric",
            month: "long",
            timeZone: "Asia/Baghdad",
          })}
        </span>
      </p>
    </section>
  );
}

function Setting({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-13 items-center gap-3 py-2">
      <span className="text-ink-3">{icon}</span>
      <span className="flex-1 text-[13px] font-semibold text-ink-2">{label}</span>
      {children}
    </div>
  );
}

function Shortcut({
  href,
  icon,
  label,
  count,
  color = "var(--brand)",
}: {
  href: string;
  icon: ReactNode;
  label: string;
  count?: number;
  color?: string;
}) {
  return (
    <Link
      href={href}
      className="tap lift flex flex-col items-start gap-2.5 rounded-2xl border border-line-2 bg-surface p-3.5 card-shadow hover:border-brand-line"
    >
      <span className="flex w-full items-center justify-between" style={{ color }}>
        {icon}
        {count != null && <span className="text-lg font-black tabular-nums leading-none text-ink">{count}</span>}
      </span>
      <span className="text-[12px] font-bold text-ink-2">{label}</span>
    </Link>
  );
}

function LatestOrder({ latest, active }: { latest: ProfilePageData["latest"]; active: number }) {
  const { t, lang } = useStore();
  return (
    <section className="rounded-2xl border border-line-2 bg-surface p-5 card-shadow">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-[15px] font-extrabold text-ink">{t("profile.latestOrder")}</h2>
        {active > 0 && (
          <span className="rounded-full bg-brand-soft px-2.5 py-1 text-[11px] font-bold text-brand">
            {t("profile.active").replace("{n}", String(active))}
          </span>
        )}
      </div>
      {latest ? (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="text-sm font-extrabold text-ink">{latest.code}</span>
            <StatusPill status={latest.status} />
            <span dir="ltr" className="text-[11px] text-ink-3">{latest.date}</span>
            <span className="ms-auto text-sm font-black text-brand">{formatPrice(latest.total, lang)}</span>
          </div>
          <div className="mt-4 rounded-xl bg-surface-2/50 p-4">
            <OrderTracker status={latest.status} />
          </div>
          <Link href="/orders" className="tap mt-3 inline-flex items-center gap-1 text-[13px] font-bold text-brand hover:underline">
            {t("profile.allOrders")}
            <ChevronEnd size={15} className="ltr:rotate-180" />
          </Link>
        </>
      ) : (
        <div className="mt-3 rounded-xl border border-dashed border-line px-4 py-6 text-center">
          <p className="text-[13px] font-semibold text-ink-2">{t("orders.empty")}</p>
          <Link href="/store" className="tap cta mt-3 inline-block rounded-xl bg-brand px-5 py-2.5 text-[13px] font-bold text-white transition">
            {t("cart.browse")}
          </Link>
        </div>
      )}
    </section>
  );
}

/** Name, phones and province: read, and edited in the same place. */
function Details({ name: savedName, profile }: { name: string; profile: ProfilePageData }) {
  const { t } = useStore();
  const { refresh } = useAuth();
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();
  const [note, setNote] = useState<"saved" | "failed" | null>(null);

  const [name, setName] = useState(savedName);
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [phone2, setPhone2] = useState(profile.phone2 ?? "");
  const [province, setProvince] = useState(profile.provinceCode ?? "");

  function open() {
    setName(savedName);
    setPhone(profile.phone ?? "");
    setPhone2(profile.phone2 ?? "");
    setProvince(profile.provinceCode ?? "");
    setNote(null);
    setEditing(true);
  }

  function save(e: React.FormEvent) {
    e.preventDefault();
    setNote(null);
    startTransition(async () => {
      const res = await updateProfileAction({
        fullName: name.trim(),
        phone: phone.trim() || null,
        phone2: phone2.trim() || null,
        provinceCode: province || null,
      }).catch(() => ({ ok: false }));
      if (!res.ok) {
        setNote("failed");
        return;
      }
      setNote("saved");
      setEditing(false);
      // The checkout and the header read the same details from the session.
      void refresh();
      router.refresh();
    });
  }

  const valid = name.trim().length >= 2 && isValidOptionalPhone(phone) && isValidOptionalPhone(phone2);

  return (
    <section className="rounded-2xl border border-line-2 bg-surface p-5 card-shadow">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-extrabold text-ink">{t("profile.contactInfo")}</h2>
        {!editing && (
          <button
            type="button"
            onClick={open}
            className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand"
          >
            <Pencil size={14} />
            {t("profile.edit")}
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} className="animate-settle mt-4 grid gap-3.5 sm:grid-cols-2">
          <Field label={t("auth.name")}>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" className="dash-input" />
          </Field>
          <Field label={t("checkout.province")}>
            <select value={province} onChange={(e) => setProvince(e.target.value)} className="dash-input cursor-pointer">
              <option value="">{t("checkout.selectProvince")}</option>
              {provinceCodes.map((code) => (
                <option key={code} value={code}>
                  {t(provinceLabelKey(code))}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("checkout.phone")} bad={phone.trim() !== "" && !isValidPhone(phone)}>
            <input
              value={phone}
              onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
              dir="ltr"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="07XXXXXXXXX"
              className="dash-input text-start"
            />
          </Field>
          <Field label={t("checkout.phone2")} hint={t("checkout.phone2Hint")} bad={phone2.trim() !== "" && !isValidPhone(phone2)}>
            <input
              value={phone2}
              onChange={(e) => setPhone2(sanitizePhoneInput(e.target.value))}
              dir="ltr"
              inputMode="numeric"
              placeholder="07XXXXXXXXX"
              className="dash-input text-start"
            />
          </Field>
          {note === "failed" && (
            <p role="alert" className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500 sm:col-span-2">
              {t("profile.saveFailed")}
            </p>
          )}
          <div className="flex gap-2 sm:col-span-2 sm:justify-end">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="tap flex-1 rounded-xl border border-line px-5 py-2.5 text-sm font-bold text-ink-2 transition hover:bg-surface-2 sm:flex-none"
            >
              {t("profile.cancel")}
            </button>
            <button
              type="submit"
              disabled={pending || !valid}
              className="tap cta flex-1 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition disabled:opacity-60 sm:flex-none"
            >
              {pending ? t("profile.saving") : t("profile.save")}
            </button>
          </div>
        </form>
      ) : (
        <dl className="mt-3 divide-y divide-line-2">
          <Row icon={<Phone size={16} />} label={t("checkout.phone")} value={profile.phone} ltr />
          {profile.phone2 && <Row icon={<Phone size={16} />} label={t("checkout.phone2Short")} value={profile.phone2} ltr />}
          <Row
            icon={<MapPin size={16} />}
            label={t("checkout.province")}
            value={profile.provinceCode && t(provinceLabelKey(profile.provinceCode))}
          />
        </dl>
      )}
      {note === "saved" && !editing && (
        <p role="status" className="mt-3 rounded-xl bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-600">
          {t("profile.saved")}
        </p>
      )}
    </section>
  );
}

function Field({ label, hint, bad, children }: { label: string; hint?: string; bad?: boolean; children: ReactNode }) {
  const { t } = useStore();
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-bold text-ink-2">{label}</span>
      {children}
      {bad ? (
        <span className="mt-1 block text-[11px] font-semibold text-red-500">{t("checkout.invalidPhone")}</span>
      ) : (
        hint && <span className="mt-1 block text-[11px] text-ink-3">{hint}</span>
      )}
    </label>
  );
}

function Row({ icon, label, value, ltr }: { icon: ReactNode; label: string; value: string | null; ltr?: boolean }) {
  const { t } = useStore();
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="text-brand">{icon}</span>
      <dt className="text-[13px] text-ink-3">{label}</dt>
      <dd dir={value && ltr ? "ltr" : undefined} className={`ms-auto text-[13px] font-bold ${value ? "text-ink" : "text-ink-3"}`}>
        {value || t("profile.notSet")}
      </dd>
    </div>
  );
}
