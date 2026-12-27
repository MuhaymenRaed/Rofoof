"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { ProfileModal } from "@/components/layout/profile-modal";
import { Home, Grid, Heart, User, Sparkles } from "@/components/icons";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import type { DictKey } from "@/lib/i18n";

/**
 * App-style bottom navigation for phones (hidden ≥ md): Home, Store, Special
 * orders, Favorites, Account.
 *
 * A FLOATING PLATE WITH A TRAVELLING BUBBLE. The plate is a rounded pane of
 * glass off the bottom edge; the active tab is lifted out of it into a round
 * bubble that slides to whichever tab is tapped, the tab's own icon rising
 * into it and its name appearing underneath. Every bit of that movement is a
 * transform or an opacity (see TAB BAR in globals.css), so it runs on the
 * compositor and costs the main thread nothing — the tap that navigates is
 * never kept waiting by the animation that answers it.
 *
 * IT MOVES ON THE TAP, NOT ON THE ROUTE. Following the pathname alone meant
 * the bubble sat still until the next page had been fetched and built — on a
 * throttled phone, four seconds after the tap for the store's grid. Now a tap
 * moves it at once and the route catches up; the slide runs on the
 * compositor, so it stays smooth while the new page is being built under it.
 *
 * The bubble also moves to Account while the profile window is open, which is
 * not a page, so every tap gets the same answer. On a page that is none of the
 * five (a product link, the dashboard) the bubble shrinks away.
 *
 * Special orders keeps its own colour — in the bar and as the bubble — because
 * making something from your own pictures is the thing this shop does that a
 * catalogue cannot, and it should never read as just another tab.
 *
 * EVERYTHING HERE STILL FITS A 320px SCREEN: five ~59px cells inside the
 * plate's margins, and only the active tab carries a label, so no label ever
 * has to share a row with its neighbours.
 *
 * The basket is deliberately NOT here. It floats on every shopping page
 * instead (FloatingCart), clear of the bubble.
 */
export function MobileTabBar() {
  const { t, wishlist } = useStore();
  const { user, ready } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  // The tab just tapped, until the route changes — from then on the route
  // says where the bubble belongs. Cleared during render when the pathname
  // moves (React's pattern for state that resets on a prop change), so a tap
  // can't come back to life when Back returns to the page it was made on.
  const [tapped, setTapped] = useState<number | null>(null);
  const [tappedOn, setTappedOn] = useState(pathname);
  if (tappedOn !== pathname) {
    setTappedOn(pathname);
    setTapped(null);
  }

  const initial = user ? (user.name?.[0] ?? "؟").toUpperCase() : null;

  const tabs: {
    /** the full name, for a screen reader */
    key: DictKey;
    /** the short one, under the bubble */
    label: DictKey;
    /** in the bar */
    icon: ReactNode;
    /** in the bubble — white on colour */
    orbIcon: ReactNode;
    orb?: string;
    href?: string;
    onClick?: () => void;
    tour?: string;
    tint?: string;
  }[] = [
    {
      key: "nav.home",
      label: "nav.home",
      href: "/",
      icon: <Home size={22} />,
      orbIcon: <Home size={21} />,
    },
    {
      key: "nav.store",
      label: "nav.store",
      href: "/store",
      icon: <Grid size={21} />,
      orbIcon: <Grid size={20} />,
    },
    {
      key: "special.page.title",
      label: "nav.special",
      href: "/special",
      icon: <Sparkles size={22} />,
      orbIcon: <Sparkles size={21} />,
      orb: CUSTOM_ORDER_COLOR,
      tint: CUSTOM_ORDER_COLOR,
    },
    {
      key: "nav.favorites",
      label: "nav.favorites",
      href: "/favorites",
      tour: "favorites",
      icon: (
        <span className="relative">
          <Heart size={22} />
          {wishlist.length > 0 && (
            <span
              key={wishlist.length}
              className="count-pop absolute -end-2 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand px-1 text-[9px] font-bold text-white"
            >
              {wishlist.length}
            </span>
          )}
        </span>
      ),
      orbIcon: <Heart size={21} filled />,
    },
    {
      key: "auth.account",
      label: "auth.account",
      tour: "profile",
      onClick: () => {
        if (!ready) return;
        if (user) setProfileOpen(true);
        else router.push("/login");
      },
      icon: initial ? (
        <span className="grid h-6 w-6 place-items-center rounded-full bg-brand text-[11px] font-black text-white">
          {initial}
        </span>
      ) : (
        <User size={22} />
      ),
      orbIcon: initial ? (
        <span className="text-[17px] font-black leading-none">{initial}</span>
      ) : (
        <User size={21} />
      ),
    },
  ];

  const routeIndex =
    pathname === "/"
      ? 0
      : pathname.startsWith("/store") || pathname.startsWith("/section/")
        ? 1
        : pathname.startsWith("/special")
          ? 2
          : pathname.startsWith("/favorites")
            ? 3
            : pathname.startsWith("/login") || pathname.startsWith("/orders")
              ? 4
              : -1;
  // The profile window first: while it is open, it is where the shopper is.
  // Then a tap still on its way, then the page itself.
  const active = profileOpen ? 4 : (tapped ?? routeIndex);

  // Where the bubble sits while hidden: wherever it last was, so it shrinks in
  // place instead of sliding home first.
  const [lastActive, setLastActive] = useState(Math.max(active, 0));
  if (active >= 0 && active !== lastActive) setLastActive(active);
  const at = active >= 0 ? active : lastActive;
  const current = tabs[at];

  return (
    <>
      <nav aria-label={t("aria.menu")} className="tabbar md:hidden">
        {/* The glass, behind everything else — see .tabbar__plate. */}
        <div aria-hidden="true" className="tabbar__plate" />

        <div className="tabbar__row">
          {tabs.map((tab, i) => {
            const isActive = i === active;
            const body = (
              <>
                <span className="tabbar__icon" style={tab.tint ? { color: tab.tint } : undefined}>
                  {tab.icon}
                </span>
                <span className="tabbar__label" style={tab.tint ? { color: tab.tint } : undefined}>
                  {t(tab.label)}
                </span>
              </>
            );
            const common = {
              className: "tabbar__cell",
              "data-active": isActive ? "" : undefined,
              "data-tour": tab.tour,
              "aria-label": t(tab.key),
            };
            return tab.href ? (
              <Link
                key={tab.key}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                onClick={() => setTapped(i)}
                {...common}
              >
                {body}
              </Link>
            ) : (
              <button
                key={tab.key}
                type="button"
                onClick={tab.onClick}
                aria-pressed={isActive}
                {...common}
              >
                {body}
              </button>
            );
          })}
        </div>

        {/* After the row, so it paints over the tabs; pointer-events: none, so
            taps still reach the tab underneath. */}
        <span
          aria-hidden="true"
          className="tabbar__bubble"
          data-hidden={active < 0 ? "" : undefined}
          style={{ "--tab-i": at } as CSSProperties}
        >
          <span
            className="tabbar__orb"
            data-tint={current.orb ? "" : undefined}
            style={{ "--orb-tint": CUSTOM_ORDER_COLOR } as CSSProperties}
          >
            <span className="tabbar__orb-tint" />
            {/* Keyed per tab so the icon replays its arrival. */}
            <span key={at} className="tabbar__orb-icon">
              {current.orbIcon}
            </span>
          </span>
        </span>
      </nav>

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
}
