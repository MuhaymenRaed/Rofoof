# Deploying to Cloudflare Workers

The storefront runs as one Cloudflare Worker, **`rofoof`**, built by
[OpenNext](https://opennext.js.org/cloudflare). It lives in the same Cloudflare
account as the `rofoof.net` zone and the `rofoof-media` R2 bucket — that
account ID is pinned in `wrangler.jsonc`, so Wrangler refuses to deploy while
logged into any other account.

Why it is built the way it is (cacheComponents off, no incremental cache, why
not vinext) is in the "Hosting" section of `AGENTS.md`.

## Where configuration lives

| What | Where | When it is read |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_INSTAGRAM_URL` | `.env.production` (committed — public by design) | Build time; inlined into browser JS |
| `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL` | `wrangler.jsonc` → `vars` | Runtime |
| `SUPABASE_SERVICE_ROLE_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` (+ optional `TELEGRAM_CHAT_ID`) | Worker secrets — `node scripts/push-worker-secrets.mjs` | Runtime |
| Everything, for local dev | `.env.local` (gitignored) | `npm run dev` / `npm run preview` |

`R2_API_TOKEN` and `R2_MANAGED_DEV_URL` in `.env.local` are not read by the
app; they don't need to go anywhere.

> A deploy **from a laptop** (`npm run deploy`) also bakes `.env.local` into the
> Worker bundle as a fallback. Worker secrets always win over it, but routine
> deploys should go through Workers Builds (below), which has no `.env.local`.

## 1. First deploy (from this machine)

```sh
npx wrangler logout        # this machine is logged into a different account
npx wrangler login         # log in with the account that owns rofoof.net
npx wrangler whoami        # must list account 45e06236194cedb375138ace97dbb0cb

npm run preview            # optional: the real Worker on http://localhost:8787
npm run deploy             # build + create/update the Worker
node scripts/push-worker-secrets.mjs
```

The deploy prints a `https://rofoof.<subdomain>.workers.dev` URL. Browsing the
catalogue works there. Login redirects and artwork upload will not work on that
hostname yet: Supabase Auth and the R2 bucket's CORS rule only allow
`rofoof.net` / `www.rofoof.net`, which is fine, because step 2 moves those onto
this Worker.

## 2. Move rofoof.net onto the Worker

In the Cloudflare dashboard, `rofoof.net` zone:

1. **DNS → Records**: delete the records that point at Vercel (an `A` record on
   `rofoof.net`, usually `76.76.21.21`, and a `CNAME` on `www`, usually
   `cname.vercel-dns.com`). Custom domains can't be attached while they exist.
2. **Workers & Pages → rofoof → Settings → Domains & Routes → Add → Custom
   domain**: add `www.rofoof.net`, then `rofoof.net`. Cloudflare creates the
   DNS records and certificates itself.
3. **Rules → Redirect Rules → Create** (this used to be a Vercel domain
   setting, and the site's canonical URL is `www`):
   - When: hostname equals `rofoof.net`
   - Then: dynamic redirect to `concat("https://www.rofoof.net", http.request.uri.path)`,
     status **308**, preserve query string.

Then check on the real domain: home and store load with photos, login (email
and Google), a cart → checkout → WhatsApp hand-off, a custom-artwork upload,
and that the order alert arrives in Telegram.

Nothing else should need to change, because these name the domain rather than
the host: the R2 bucket's CORS origins, the Telegram webhook
(`https://www.rofoof.net/api/telegram/webhook`), and Supabase Auth's URL
configuration. Do glance at **Supabase → Authentication → URL Configuration**:
if the Site URL or a redirect URL is a `*.vercel.app` address, replace it with
`https://www.rofoof.net`. If Telegram alerts don't arrive, call
`getWebhookInfo` on the bot and look at `last_error_message`.

## 3. Deploy on every push (Workers Builds)

**Workers & Pages → rofoof → Settings → Build → Connect** the GitHub repo.
Cloudflare's default commands work as they are:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
| Preview command (other branches) | `npx wrangler versions upload` — see below |
| Root directory | `/` |

`npm run build` is `scripts/build.mjs`: on Workers Builds (Cloudflare sets
`WORKERS_CI=1`) it runs the OpenNext build, which leaves the Worker in
`.open-next/`; anywhere else it is a plain `next build`. `npx wrangler deploy`
recognises an OpenNext project and hands over to `opennextjs-cloudflare
deploy` by itself. (A plain `next build` leaves no `.open-next/worker.js`, so
with the default build command the deploy would have nothing to ship.) The
OpenNext commands (`npx opennextjs-cloudflare build` / `deploy` / `upload`)
work in these fields too.

**Preview command.** Cloudflare defaults it to `npx wrangler preview`
(Workers Previews, in beta), which gives each branch a Preview; `npx wrangler
versions upload` (a Version URL per push) is the stable alternative. Pushes to
`main` never use it.

### One account only

Connect the repo to Workers Builds in the shop's account —
`45e06236194cedb375138ace97dbb0cb`, the one pinned in `wrangler.jsonc` — and
nowhere else.

On 2026-12-10 a second account, `6ad4dea531b3e613caf54da62b960211`, also had a
Worker named `rofoof` connected to this repo. Every push built in both: the
shop's account deployed, and the other one failed. Its `wrangler deploy` ends
with `The account_id in your wrangler.jsonc file must match the account_id for
this account. Please update your wrangler.jsonc file with {"account_id":"6ad4…"}`,
and its `wrangler preview` with `No access to the specified resource` on the
shop's account. **Don't follow that advice** — it would point every deploy at
an account without the domain, the bucket or the secrets. In the second
account, disconnect the repository (**Workers & Pages → rofoof → Settings →
Build**), or delete that Worker; its build variables hold copies of the
production secrets.

`scripts/build.mjs` now stops such a build in its first second with this
explanation, instead of building for minutes before Wrangler refuses.

No build variables are needed: public config comes from `.env.production`,
secrets are already on the Worker, and Node's version comes from
`.node-version`.

## 4. Retire Vercel

Once the domain serves from Cloudflare: in the Vercel project, remove the
`rofoof.net` / `www.rofoof.net` domains and disconnect the Git repository, so
pushes stop building there and posting failing checks to GitHub.

## Plan limits worth knowing

- **Worker size**: the bundle is ~2.2 MiB gzipped (Workers Free allows 3 MiB,
  Paid 10 MiB). `npx wrangler deploy --dry-run --outdir .wrangler/dry` prints
  the current size.
- **CPU time**: Workers Free allows 10 ms of CPU per request, and rendering a
  Next.js page can exceed that. If pages fail with error **1102** ("Worker
  exceeded resource limits"), move the account to Workers Paid ($5/month).

## Adding a cache later

Every page currently renders fresh against Supabase, which keeps the app's
~100 `revalidateTag`/`revalidatePath` calls trivially correct. If load ever
calls for caching, add all three of OpenNext's pieces together — R2
incremental cache, D1 tag cache and Durable Object queue
(https://opennext.js.org/cloudflare/caching). An incremental cache without the
tag cache would serve stale prices after admin edits.
