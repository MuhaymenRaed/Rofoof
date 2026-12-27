"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useCatalog } from "@/components/providers/store-provider";
import { PolicyModal, type PolicySection } from "@/components/layout/policy-modal";
import { ReplayTourButton } from "@/components/tour/replay-tour-button";
import { Instagram, Whatsapp, MapPin, Phone, Truck } from "@/components/icons";
import {
  WHATSAPP_URL,
  WHATSAPP_NUMBER,
  INSTAGRAM_URL,
  formatWhatsappDisplay,
} from "@/lib/contact";
import type { DictKey } from "@/lib/i18n";

const SHOP_LINKS: { href: string; key: DictKey }[] = [
  { href: "/store", key: "nav.store" },
  { href: "/special", key: "special.page.title" },
  { href: "/orders", key: "nav.orders" },
  { href: "/favorites", key: "nav.favorites" },
];

// Each link opens the Policy modal scoped to its own section.
const HELP_LINKS: { key: DictKey; section: PolicySection }[] = [
  { key: "footer.policies", section: "all" },
  { key: "footer.returns", section: "returns" },
  { key: "footer.shipping", section: "shipping" },
];

export function Footer() {
  const { t } = useCatalog();
  const [policySection, setPolicySection] = useState<PolicySection | null>(null);
  const year = 2026;

  return (
    // The room the phone's floating tab bar needs is inside the footer, not under
    // the page: outside it, a strip of the page's own colour showed behind the bar.
    <footer className="reveal tabbar-clearance mt-16 border-t border-line-2 bg-surface">
      <div className="mx-auto max-w-6xl px-4 pb-6 pt-12 sm:px-6 md:pb-12">
        {/* Stacked and centered on phones; columned and start-aligned from sm up */}
        <div className="grid gap-10 text-center sm:grid-cols-2 sm:text-start lg:grid-cols-4">
          {/* Brand */}
          <div className="lg:col-span-1">
            <div className="flex items-center justify-center gap-2 sm:justify-start">
              <Image
                src="/logo.png"
                alt=""
                width={36}
                height={36}
                className="h-9 w-9 shrink-0 object-contain"
              />
              <span className="text-xl font-black text-brand">{t("brand.name")}</span>
            </div>
            <p className="mx-auto mt-3 max-w-xs text-[13px] leading-relaxed text-ink-2 sm:mx-0">
              {t("footer.tagline")}
            </p>
            <div className="mt-4 flex items-center justify-center gap-2 sm:justify-start">
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="tap grid h-9 w-9 place-items-center rounded-lg border border-line text-ink-2 transition hover:border-brand hover:bg-brand-soft hover:text-brand"
              >
                <Instagram size={17} />
              </a>
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="WhatsApp"
                className="tap grid h-9 w-9 place-items-center rounded-lg border border-line text-ink-2 transition hover:border-brand hover:bg-brand-soft hover:text-brand"
              >
                <Whatsapp size={17} />
              </a>
            </div>
          </div>

          {/* Shop */}
          <nav>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-3">
              {t("footer.shop")}
            </h3>
            <ul className="space-y-2.5">
              {SHOP_LINKS.map((l) => (
                <li key={l.href}>
                  <Link
                    href={l.href}
                    className="tap text-[13px] font-medium text-ink-2 transition hover:text-brand"
                  >
                    {t(l.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* Help */}
          <nav>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-3">
              {t("footer.help")}
            </h3>
            <ul className="space-y-2.5">
              {HELP_LINKS.map((l) => (
                <li key={l.key}>
                  <button
                    type="button"
                    onClick={() => setPolicySection(l.section)}
                    className="tap text-[13px] font-medium text-ink-2 transition hover:text-brand"
                  >
                    {t(l.key)}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Contact */}
          <div>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-ink-3">
              {t("footer.contact")}
            </h3>
            <ul className="space-y-2.5 text-[13px] font-medium text-ink-2">
              <li className="flex items-center justify-center gap-2 sm:justify-start">
                <Truck size={16} className="text-brand" />
                {t("footer.delivery")}
              </li>
              <li className="flex items-center justify-center gap-2 sm:justify-start">
                <MapPin size={16} className="text-brand" />
                {t("footer.location")}
              </li>
              <li className="flex items-center justify-center gap-2 sm:justify-start" dir="ltr">
                <Phone size={16} className="text-brand" />
                <a
                  href={`tel:+${WHATSAPP_NUMBER}`}
                  className="tap hover:text-brand"
                >
                  {formatWhatsappDisplay()}
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Replay the guided walkthrough — it auto-runs only once, so this is
            the way back to it. Its own row so it reads as an action rather than
            another footer link. */}
        <div className="mt-8 flex justify-center border-t border-line-2 pt-6 sm:justify-start">
          <ReplayTourButton />
        </div>

        <div className="mt-6 flex flex-col items-center justify-between gap-3 border-t border-line-2 pt-6 text-xs text-ink-3 sm:flex-row">
          <p>
            © {year} رفوف · rofoof — {t("footer.rights")}{" "}
            <a
              href="https://muhaymen-raed-portfolio.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-ink-2 underline decoration-dotted underline-offset-2 transition hover:text-brand"
            >
              Qcode
            </a>
          </p>
          <p className="flex items-center gap-1.5">
            <Truck size={14} /> {t("footer.location")}
          </p>
        </div>
      </div>

      <PolicyModal
        open={policySection !== null}
        section={policySection ?? "all"}
        onClose={() => setPolicySection(null)}
      />
    </footer>
  );
}
