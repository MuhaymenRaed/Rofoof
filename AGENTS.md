<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Who this is for

Shoppers in Iraq, on phones, mostly on unstable mobile data. Arabic first —
the layout is RTL and uses logical properties (`start`/`end`, never
`left`/`right`). Every user-facing string needs both `ar` and `en` in
`lib/i18n.ts` — keys are typed, so a missing one is a compile error rather than
a silent fallback.

Assume any request can drop halfway. Prefer something that recovers by itself
over something that needs the customer to understand what went wrong.

# Images

Next's built-in image optimizer is **off**. On Vercel it was metered, this
shop ran the allowance out, and once it went every `/_next/image` request
answered 402 and the whole catalogue turned into broken thumbnails. Its
Cloudflare counterpart (an `IMAGES` binding → Cloudflare Images) is metered
too, so `wrangler.jsonc` deliberately has none. We do not pay for a
replacement and we do not proxy through a third party (another hop in front of
photos is the last thing these shoppers need).

Instead, `next.config.ts` sets `loader: "custom"` and points at
`lib/image-loader.ts`. **Resizing happens once, in the admin's browser, at
upload time.** `lib/webp.ts` writes a ladder of width-tagged siblings —
`…-w400.webp`, `…-w800.webp`, `…-w1600.webp` — and the loader just picks one.
No request touches a metered service, on any host.

Two rules follow, and getting either wrong is what ran the *storage* egress
quota out:

- **Every remote image needs a `sizes`.** The loader turns `sizes` into a real
  `srcset` over that ladder; without one the browser assumes `100vw` and
  fetches the largest file for a 40px avatar.
- **Never write a storage URL by hand.** Upload through `uploadImagePair()`
  (`lib/upload-image.ts`), which writes the whole ladder and only tags the
  full-size object once its siblings are stored. A `-w<n>` tag is a promise the
  loader trusts without checking. Untagged URLs (legacy rows, `/logo.png`,
  blob: previews) pass through untouched, so a deploy can safely land before
  `scripts/backfill-image-variants.mjs` has run.

**Media is on Cloudflare R2, not Supabase Storage.** Supabase's 1 GB free tier
ran out at 1.5 GB across 23k objects, so the files moved to R2 (10 GB free) and
are served from `https://media.rofoof.net`. The database did NOT move. Keys kept
their Supabase paths byte-for-byte, with the old bucket name as the first
segment (`product-images/…`, `custom-artwork/…`), precisely so the `-w<n>`
ladder above kept working — see `lib/r2.ts`.

One consequence worth knowing before touching uploads: **the browser can no
longer write to storage directly.** Supabase had RLS deciding who could write
what; R2 has no per-user auth and its secret must never reach the client. So
`uploadImagePair()` asks the server to sign the exact keys it is about to write
and PUTs to those URLs. The permission split RLS used to enforce —
`product-images` admin-only, `custom-artwork` open to any visitor — now lives in
`lib/actions/upload.ts`. Keep it there and keep it that shape.

That PUT goes from the browser straight to
`<account>.r2.cloudflarestorage.com`, so **the bucket's CORS rules are part of
the upload path** and nothing in this repo will tell you they are wrong. Every
header `uploadImagePair()` sends has to be in `AllowedHeaders`:
`content-type`, `cache-control` and — for anonymous artwork —
**`if-none-match`**. That last one was missed and customer artwork upload was
dead for two days: an anonymous write is signed create-only, the browser must
send `If-None-Match: *`, and R2 answered the preflight with 403 before the PUT
was ever sent. Admin uploads kept working throughout, because they are the one
path that does NOT send it. `AllowedOrigins` must carry both `rofoof.net` and
`www.rofoof.net`; shoppers arrive on either from Instagram.

**The database has an opinion about where artwork lives too.** `place_order()`
and `place_custom_request()` refuse any custom-design URL that is not ours —
`invalid_image_url` — which is right, because those URLs are rendered and
clicked on the admin's orders board. The host list is `is_artwork_url()`
(`docs/artwork-urls-r2.sql`), and it is the ONE place that knows it; the move to
R2 broke checkout for every custom order for a day because that test was
hand-inlined in both functions and only the app side was updated. A shopper's
cart also holds storage URLs, in their own localStorage where no migration can
reach it, so anything arriving from the client goes through `toCurrentMediaUrl()`
(`lib/media.ts`) before it is stored.

**An uploaded SVG would be stored XSS, and two things stop it.** Customer
artwork upload is deliberately unauthenticated, these URLs are opened directly
(the orders board links to artwork with `target="_blank"`), and an SVG is a
script document.

1. **`content-type` is signed into the presigned URL**
   (`signableHeaders` in `lib/actions/upload.ts`). By default the presigner
   signs only `content-length;host;if-none-match`, which would leave the
   content-type allowlist advisory — declare `image/webp`, PUT
   `image/svg+xml`, and R2 stores and serves an executable document. Both the
   hole and the fix were verified against the live bucket. Do not drop that
   option thinking the allowlist alone is doing the work.
2. **A Cloudflare response-header rule on `media.rofoof.net`** sets
   `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline';
   sandbox` and `X-Content-Type-Options: nosniff` on every response from that
   host. It lives in the `http_response_headers_transform` phase of the
   `rofoof.net` zone. This is the layer that also covers the 23k objects
   migrated from Supabase, which were uploaded under the old rules.

Keys must also end `.webp`/`.jpg`/`.png`, so nothing is addressable as an SVG
in the first place.

**Section music is the one file that isn't an image, and it has its own door.**
An admin's mp3 goes through `signAudioUploadAction` (`lib/actions/upload.ts`):
admin-only from its first line, the key made on the server
(`product-images/audio/<uuid>.mp3`), the content type fixed and signed. Don't
add `audio/mpeg` to `ALLOWED_CONTENT_TYPES` instead — that list is what any
visitor may send. It is made lighter first, in the admin's browser
(`lib/shrink-mp3.ts`). The question about `window` around its `import()` looks
idle and isn't: it is what keeps the encoder out of the Worker, which may only be
so large.

Nothing else sits in front of Storage: no proxy to absorb a dropped request,
and `next/image` never retries one it lost. So, for any remote Storage URL:

- Use `RetryImage` (`components/ui/retry-image.tsx`), or `ProductMedia` for
  product photos. Never bare `next/image`. Both retry five times on a widening
  ladder, reload themselves the moment the browser reports the connection back,
  and fall back to `OfflineNotice`.
- `OfflineNotice` names the connection as the cause rather than showing a
  broken-image glyph. It is deliberately **non-interactive** — it renders inside
  product cards, gallery thumbnails and order links, where a button would nest
  inside a button or an anchor. It sizes off its own container via `@container`,
  so no caller passes a size.
- Bare `next/image` is still correct for bundled assets (`/logo.png`) and
  in-browser blob previews — no network, nothing to retry.
- Pictures that are swiped go in `PhotoStrip` (`components/ui/photo-strip.tsx`),
  and whatever lies over them in its `over`. A finger that begins on a button
  placed beside the strip moves nothing, and in Arabic Chrome takes that push for
  "back" and leaves the page.
- Uploads are re-encoded to WebP and capped client-side before they reach
  Storage (`lib/webp.ts`). Keep new upload paths going through it.
- The service worker (`public/sw.js`) caches media images and **nothing
  else** — HTML, RSC payloads and every Supabase REST call still go to the
  network, so prices and stock can't go stale. It leaves the section music
  alone too: players ask for byte ranges, which a cached whole file can't answer. Image objects are immutable
  (every path carries a UUID or timestamp), which is the only reason that
  exception is safe.

# Database changes

Table rows can be read and written directly through the service-role client.
DDL cannot — `CREATE OR REPLACE FUNCTION`, `ALTER TABLE` and friends have to be
run by hand in the Supabase SQL editor, so schema and code land at different
times and in either order.

Write the frontend so it survives arriving first: send new RPC arguments
conditionally, and fall back to the old column set when a `select` for new
columns errors. A deploy must never depend on a migration that may not be
applied yet.

**One answer from the API holds 1,000 rows at most**, whatever `.limit()` says,
and nothing marks it as cut short: "most ordered" was ranked for weeks from half
the order lines. Count and add up in SQL (`shop_report()`,
`sales_by_product()`), not over rows in JavaScript.

# Store, sections and filters

- **The store is a section page too**: the same banner, falling shapes and music
  as `/section/<code>`, under the code `store`. Every look lives in
  `section_styles`, one row per code: `home`, `store`, `special`, a category's
  own code, and `sub--<code>` for a part of one (Resident Evil inside gaming). A
  part wears its section's look wherever it has none of its own (`withSub()`,
  `lib/sections.ts`).
- **What a pick means is in `lib/filters.ts`**, for the store and the section
  pages alike: picks add up inside a row and narrow each other between the rows.
- **A filter asks the server for nothing.** The catalogue is already on the page,
  so a press changes the address with `showQuery()` (`lib/url-params.ts`) inside
  `QuickPicks`, which lights the chip before the grid has been drawn again.
  `router.push` there would fetch the whole page for every press.
- **Special orders have no built-in products.** All of them are rows of
  `special_products`, and `sizes` says whether one comes in large, small or both:
  never assume two.
- **A disc is ordered by name** (`components/special/disc-form.tsx`): `title`,
  `device` ("" = the shop chooses) and up to six `pictures`, which only explain the
  order. An order can have none, so never decide by its pictures whether to show it.
  Discs ordered before that have a `url` and no `title`, and are shown like any
  other design.
- **A shop product can be sold large and small** (`products.two_sizes`), from one
  stock. `price`, or the design's own, is the large one's; `price_small` is one
  design's whichever it is, and empty means the same. A line without a size is
  large. The size is part of `cartLineKey()`, and an order line keeps it in
  `custom_spec.size`, so a `custom_spec` alone doesn't make a special order.
- **A sticker sheet is drawn in two places** with the same measures: on screen by
  `SheetPreview` (`components/special/pieces.tsx`), as a PNG by
  `lib/sheet-png.ts`. Change them together.

# Saving

- **No `router.refresh()` after an action that calls `revalidatePath`.** Its own
  answer already carries the fresh page. On the pages Next treats as static (`/`,
  `/special`, `/favorites`) the second request can join a render that was already
  under way for someone else, and put the page from before the save back up.
- **Report to a parent from the event, never from an effect that depends on the
  callback.** With an inline callback that is an endless loop: it redrew the
  section editor 1,150 times a second for as long as it was open, and showed up
  as a save button stuck on "…".

# Phone notifications

`app/api/push/route.ts` signs phones up, `lib/push/` seals, signs and sends,
`public/sw.js` shows them, `lib/push-client.ts` is the page's side.

- **The signing key is made from `SUPABASE_SERVICE_ROLE_KEY`**, so there is no
  secret to set up. Change that key and every phone signs up again by itself, on
  its next visit.
- **`lib/push/hosts.ts` is a security check, not a list of preferences.** Anyone
  may register an address and the server then posts to it. Without the list that
  is a way to make our server call any address on the internet.
- A phone's address is a secret: `push_subscriptions` is closed to everyone but
  the service role, and only the address's host is ever logged.
- **Any step of turning them on can fail once and work a second later**, so
  `connect()` goes through them three times by itself before it says anything.
  What still fails is told to our log by the phone (`PATCH /api/push`): the step,
  and the browser's word for why.
- Permission can't be forced. The browser asks once, only inside a tap, and "no"
  is final, so our own window asks first (`push-prompt.tsx`) and waits until
  nothing is open and the hand has paused. An iPhone has notifications only for
  the installed app.

- **Ask `"serviceWorker" in navigator`, never `if (!navigator.serviceWorker)`.**
  Turbopack takes the object for always there and drops the second check from the
  build, though the source still has it. Instagram's browser on an iPhone has no
  service workers, so the bell broke every page there for three days while
  everything else looked fine. Test such a thing on the built site, in WebKit, with
  `serviceWorker` deleted from `Navigator.prototype`.

# Music and the font

- One player for the life of the app (`lib/sound-player.ts`), with two audio
  elements, like a DJ's decks: what is on plays until the next track has really
  begun. A phone lets a page play only after a tap, and Safari only the element
  that tap started, so the first tap frees both. An iPhone ignores
  `audio.volume`, so the strength an admin sets goes through `lib/loudness.ts`.
- **Only the beginning of a track is loaded ahead** (`preload="metadata"`: 0.1 MB,
  where `auto` takes 2.6). A pressed filter says so from the press itself
  (`openAtOnce()`, `lib/hooks/use-page-style.ts`), so its music doesn't wait for
  the grid to be drawn again.
- **Listen in Chrome, not only in Edge.** Edge alone wants about a minute of an
  mp3 before the first note, and refuses a track it already has a part of, which
  is what `?retry=1` is for.
- The font (`app/fonts`) is Baloo Bhaijaan 2, one variable file cut down to Arabic,
  Persian and Latin; `LICENSE.txt` beside it says how. A letter outside that set
  falls back to the phone's own font, and so do four Kurdish ones the original
  never had (ڕ ڵ ۆ ێ). To add a letter, cut the original again.

# Hosting: Cloudflare Workers (OpenNext)

The app runs on Cloudflare Workers through `@opennextjs/cloudflare`, not on
Vercel. `npm run build` is the plain Next build everywhere except Workers
Builds (`WORKERS_CI=1`), where `scripts/build.mjs` runs the OpenNext build
instead — Cloudflare's default deploy needs `.open-next/`, which a plain
`next build` doesn't produce. Keep that script's `NEXT_PRIVATE_STANDALONE`
guard: OpenNext calls `npm run build` back for its Next step, and without the
guard the two recurse. It also stops any build running in a Cloudflare account
other than the one pinned in `wrangler.jsonc` — the repo has been connected to
a second account before, and that account's builds can never deploy. `npm run preview` runs the real Worker locally
(workerd) and is the check that matters before a deploy — several things
below pass `next build` and only break there. Setup, env vars and the domain
cutover are in `docs/deploy-cloudflare.md`.

- **A push to any branch but `main` builds a preview**, which needs the
  `previews` block in `wrangler.jsonc` and inherits nothing from above it.
- **`cacheComponents` is off, on purpose.** With it on, every page render
  hangs on workerd and the shopper gets a 500 (opennextjs-cloudflare#1318).
  Don't turn it back on without loading pages in `npm run preview`.
- **vinext was rejected for this app**: it ignores `images.loaderFile` and
  never builds a `srcset` from a custom loader, which silently breaks the
  `-w<n>` ladder above.
- **No incremental cache** (`open-next.config.ts`): every page renders fresh,
  and `unstable_cache` runs its callback every time. Adding an R2 incremental
  cache without a D1 tag cache would make every `revalidateTag`/
  `revalidatePath` a no-op and serve stale prices.
- **Public data comes from `getStorefront()`** (`lib/data/catalog.ts`, or the
  getters beside it), never from a table read in a page. With nothing cached,
  one page view had the server read the whole catalogue about seven times — Next
  prefetches the links on it — and the shop used 12.8 GB of Supabase's 5 GB in
  three weeks. `lib/data/shared-copy.ts` keeps one copy in Cloudflare's Cache
  API and asks `catalog_version()`, a few bytes, on every render whether it is
  still true. **A new public table goes in two places**: a reader in `READERS`,
  and its name in `catalog_version()`. Without the second, a change to it can
  take six hours to show.
- **`@aws-sdk/client-s3` is in `transpilePackages`** — left external, the
  Cloudflare build symlinks it, which fails on Windows with EPERM.
- **`@opentelemetry/api` is pinned to 1.9.0.** supabase-js optionally
  `import()`s it; 1.10 resolves that to an `.mjs` file Next's tracer never
  copies and the Worker bundle fails to build.
- **`proxy.ts` runs as Node middleware**, which OpenNext marks experimental.
  It fails open by design (see the file), so a break there costs session
  refresh, not the storefront.
- **Secrets live in Worker secrets, never in `wrangler.jsonc`.** OpenNext also
  bakes every `.env*` file it finds into the Worker at build time, so a deploy
  from a laptop carries `.env.local` inside the bundle; CI deploys don't.
