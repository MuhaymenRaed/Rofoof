import type { NextConfig } from "next";

const securityHeaders = [
  // Prevent the site from being framed by another origin (clickjacking).
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  // Stop browsers from MIME-sniffing a response away from its declared type.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Send full origin+path to same-site links, only the origin cross-site.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Lock down APIs this storefront never uses.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
];

const nextConfig: NextConfig = {
  // OFF on Cloudflare Workers. Partial Prerendering (`cacheComponents`) hangs
  // every page render on workerd with the current OpenNext adapter: the
  // runtime cancels the request as "hung" and the shopper gets a 500 — even
  // the 404 page. The fix is opennextjs/opennextjs-cloudflare#1318 (unmerged
  // as of 2026-12-01). Nothing here uses `"use cache"`/`cacheLife`, so the
  // only loss is the instant static shell; pages still stream through their
  // Suspense boundaries. Re-enable once that fix ships, then re-run
  // `npm run preview` and load a few pages before deploying.
  cacheComponents: false,
  // Don't advertise the framework in responses.
  poweredByHeader: false,
  // Bundle the R2 presigner's S3 client instead of leaving it external.
  // Next externalizes @aws-sdk/client-s3 by default, and Turbopack then emits
  // it as a hashed alias (`@aws-sdk/client-s3-<hash>`) that the Cloudflare
  // build (OpenNext) has to recreate as a symlink — which Windows refuses
  // without Developer Mode, failing `npm run deploy` locally with EPERM.
  // Bundled, it is plain JS that runs on Workers like everything else.
  transpilePackages: ["@aws-sdk/client-s3"],
  images: {
    // Our own optimizer, and it costs nothing.
    //
    // Hosted optimizers are metered — Cloudflare Images on Workers, and
    // Vercel's before that. This shop ran Vercel's allowance out: every
    // /_next/image request then answers 402 Payment Required and the whole
    // catalogue renders as broken thumbnails — a hard outage arriving without
    // warning. `unoptimized: true` was the emergency stop for that, but it also
    // switched off `srcset` generation, so every `sizes` prop in the app went
    // inert and a 40px avatar started downloading a full 1600px photo. That is
    // what then ran the *storage* egress quota out instead.
    //
    // A custom loader fixes both. It is a pure function (lib/image-loader.ts)
    // that maps the width next/image asks for onto a file we already generated
    // at upload time, so:
    //   - nothing is proxied through /_next/image — the meter is never touched,
    //     on Cloudflare or anywhere else, and there is no quota left to exhaust;
    //   - `srcset` works again, so the browser picks the smallest adequate file
    //     and every existing `sizes` prop starts earning its keep.
    //
    // Resizing happens once, in the admin's browser, when the photo is uploaded
    // (lib/webp.ts) — never per request, and never on someone else's invoice.
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",
    // Deliberately narrow, and deliberately matched to VARIANT_WIDTHS in
    // lib/media.ts plus the full-size cap. Next builds `srcset` from these, so
    // listing a width we never store would just make the loader round it back
    // down — fewer, truthful entries keep the markup honest and small.
    deviceSizes: [400, 800, 1600],
    // Only ever consulted for images with a `sizes` prop narrower than the
    // viewport (list rows, cart lines). Must stay below the smallest
    // deviceSize; both round up to the 400px variant.
    imageSizes: [128, 256],
    // Inert while `loader` is custom (nothing reaches the built-in optimizer to
    // be validated), kept so the allowed hosts stay documented in one place.
    remotePatterns: [
      // Media lives on Cloudflare R2 now; Supabase stays listed because rows
      // written before the migration keep their old URLs until
      // docs/media-urls-to-r2.sql has run, and both have to render meanwhile.
      { protocol: "https", hostname: "media.rofoof.net" },
      { protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" },
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
