import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { LangScript } from "@/components/layout/lang-script";
import { JsonLd } from "@/components/seo/json-ld";
import { organizationSchema, webSiteSchema } from "@/lib/seo";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { AuthProvider } from "@/components/providers/auth-provider";
import { StoreProvider } from "@/components/providers/store-provider";
import { PageTransition } from "@/components/layout/page-transition";
import {
  getProducts,
  getAnnouncement,
  getCategories,
  getSubcategories,
  getFandoms,
  getOffers,
  getVolumeTiers,
  getSiteSettings,
  getFeaturedGroups,
  getSpecialProducts,
  getSectionStyles,
} from "@/lib/data/catalog";
import { ManualOrderModal } from "@/components/layout/manual-order-modal";
import { Ticker } from "@/components/layout/ticker";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CartDrawer } from "@/components/layout/cart-drawer";
import { QuickViewModal } from "@/components/layout/quick-view-modal";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { FloatingCart } from "@/components/layout/floating-cart";
import { VisitTracker } from "@/components/layout/visit-tracker";
import { InstallPrompt } from "@/components/layout/install-prompt";
import { PushPrompt } from "@/components/layout/push-prompt";
import { OfflineBanner } from "@/components/layout/offline-banner";
import { DeviceIdKeeper } from "@/components/layout/device-id-keeper";
import { TourProvider } from "@/components/tour/tour-provider";
import { SeasonLayer } from "@/components/season/snow-field";
import { SectionSound } from "@/components/sections/section-sound";
import { WelcomeBack } from "@/components/home/welcome-back";

/**
 * IBM Plex Sans Arabic, cut down to the letters the shop writes in: half of what
 * the full files weigh. How, and under what licence: app/fonts/LICENSE.txt.
 *
 * Three weights, and a page downloads only those it uses. `font-medium` is drawn
 * with the regular, `font-extrabold` and `font-black` with the bold, which is
 * the heaviest there is.
 */
const siteFont = localFont({
  src: [
    { path: "./fonts/rofoof-sans-400.woff2", weight: "400" },
    { path: "./fonts/rofoof-sans-600.woff2", weight: "600" },
    { path: "./fonts/rofoof-sans-700.woff2", weight: "700" },
  ],
  variable: "--font-site",
  display: "swap",
  // `preload: false` because the hint never arrived in time to be worth
  // anything. Next emits font preloads through the RSC flight stream, which
  // React only processes once the main bundle has run; by then the stylesheet
  // in <head> has long since requested the font itself. All the hint managed to
  // do was make Chrome log "preloaded but not used within a few seconds". The
  // stylesheet link is the real discovery path, and it is already immediate.
  preload: false,
});

// Canonical origin for metadata/OG/canonical URLs. www is the Production host
// (rofoof.net 308-redirects to it). Override per-env with NEXT_PUBLIC_SITE_URL.
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.rofoof.net";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "رفوف · rofoof — ستكرات وميداليات صناعة عراقية",
    template: "%s · رفوف",
  },
  description:
    "متجر رفوف (rofoof) للستكرات والبروشات والميداليات والبوسترات صناعة عراقية — توصيل لجميع محافظات العراق. رفوف · rofoof · roufouf.",
  applicationName: "رفوف · rofoof",
  keywords: [
    "رفوف",
    "rofoof",
    "روفوف",
    "rofof",
    "rufoof",
    "roufouf",
    "rofoof العراق",
    "rofoof iraq",
    "ستكرات",
    "بروشات",
    "ميداليات",
    "بوسترات",
    "ستكرات العراق",
    "stickers Iraq",
    "medals",
    "brooches",
    "posters",
    "العراق",
  ],
  authors: [{ name: "rofoof" }],
  alternates: {
    canonical: "/",
    languages: { "ar-IQ": "/", en: "/" },
  },
  openGraph: {
    type: "website",
    siteName: "رفوف · rofoof",
    title: "رفوف · rofoof — ستكرات وميداليات صناعة عراقية",
    description:
      "ستكرات، بروشات، ميداليات وبوسترات لكل اهتماماتك — توصيل لجميع محافظات العراق.",
    locale: "ar_IQ",
    images: ["/logo.png"],
  },
  twitter: {
    card: "summary_large_image",
    title: "رفوف · rofoof",
    description: "ستكرات وميداليات صناعة عراقية — توصيل لجميع محافظات العراق.",
    images: ["/logo.png"],
  },
  // Browser tab uses the transparent mascot; the Apple touch icon needs an
  // opaque square (iOS doesn't composite transparency), so it gets icon-192.
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F3EE" },
    { media: "(prefers-color-scheme: dark)", color: "#0C0B0A" },
  ],
  // Edge-to-edge on notched phones; the tab bar pads itself with
  // env(safe-area-inset-bottom) so it clears the home indicator.
  viewportFit: "cover",
};

// next-themes handles the theme before paint; language/direction is applied by
// /public/lang-init.js (loaded beforeInteractive in the body below).

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const [
    products,
    announcement,
    categories,
    subcategories,
    fandoms,
    offers,
    volumeTiers,
    siteSettings,
    featuredGroups,
    specialProducts,
    sectionStyles,
  ] = await Promise.all([
    getProducts(),
    getAnnouncement(),
    getCategories(),
    getSubcategories(),
    getFandoms(),
    getOffers(),
    getVolumeTiers(),
    getSiteSettings(),
    getFeaturedGroups(),
    getSpecialProducts(),
    getSectionStyles(),
  ]);

  return (
    <html lang="ar" dir="rtl" className={`${siteFont.variable} h-full`} suppressHydrationWarning>
      <head>
        {/* Runs during <head> parsing — before the body paints — so English
            visitors never flash RTL. Memoized so it never re-renders client-side. */}
        <LangScript />
        {/* Structured data: maps brand spellings/translations to one entity.
            Rendered from this Server Component and sanitized against XSS. */}
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [organizationSchema(SITE_URL), webSiteSchema(SITE_URL)],
          }}
        />
      </head>
      <body className="min-h-full antialiased">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <AuthProvider>
            <StoreProvider
              products={products}
              categories={categories}
              subcategories={subcategories}
              fandoms={fandoms}
              featuredGroups={featuredGroups}
              offers={offers}
              volumeTiers={volumeTiers}
              siteSettings={siteSettings}
              specialProducts={specialProducts}
              sectionStyles={sectionStyles}
              initialAnnouncement={announcement}
            >
              {/* Wraps everything the tour points at AND the footer's replay
                  button, which needs the same context to start it. */}
              <TourProvider>
                {/* The seasonal snow, behind everything (z-index -1 in the
                    root stacking context). Outside the wrapper below on
                    purpose: nothing between it and <body> may create a
                    stacking context, or the snow would paint over the page. */}
                <SeasonLayer />
                <div className="flex min-h-screen flex-col">
                  <InstallPrompt />
                  <Ticker />
                  <Header />
                  <main className="flex-1">
                    <PageTransition>{children}</PageTransition>
                  </main>
                  <Footer />
                </div>
                <MobileTabBar />
                {/* One basket for the whole site, on every page — see the
                    note in FloatingCart. */}
                <FloatingCart />
                {/* The page's music, where the admin gave it any */}
                <SectionSound />
                {/* What someone missed, when they've been away a while */}
                <WelcomeBack />
                {/* Notifications on the phone: kept right, and asked for */}
                <PushPrompt />
                <OfflineBanner />
                {/* Renders nothing — keeps the coupon device marker alive */}
                <DeviceIdKeeper />
                {/* Renders nothing — records one page view per page per tab, so
                    the dashboard can report visits. Mounted after the keeper,
                    which is what guarantees there is a marker to record. */}
                <VisitTracker />
                <CartDrawer />
                <QuickViewModal />
                {/* Renders nothing for anyone but an admin — see ManualOrderModal */}
                <ManualOrderModal />
              </TourProvider>
            </StoreProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
