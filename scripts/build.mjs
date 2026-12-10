#!/usr/bin/env node
/**
 * `npm run build` — what it builds depends on who is asking.
 *
 * On Cloudflare Workers Builds (WORKERS_CI=1, set by Cloudflare): the full
 * OpenNext build, which leaves the Worker in .open-next/. The dashboard runs
 * `npm run build` and then `npx wrangler deploy` (Cloudflare's defaults), and
 * wrangler hands an OpenNext project over to `opennextjs-cloudflare deploy` —
 * which needs .open-next/ to exist. A plain `next build` there left nothing to
 * deploy: wrangler.jsonc's entry point, .open-next/worker.js, only exists once
 * OpenNext has run. Doing it here means the default commands work, and so do
 * the ones docs/deploy-cloudflare.md lists.
 *
 * Inside that OpenNext build: OpenNext runs `npm run build` itself for the
 * Next.js step, after setting NEXT_PRIVATE_STANDALONE=true. That call must be
 * a plain `next build`, or the two would keep calling each other.
 *
 * Anywhere else (a laptop, any other CI): a plain `next build`, as before. For
 * the real Worker locally use `npm run build:cf`, `npm run preview` or
 * `npm run deploy`.
 */
import { spawnSync } from "node:child_process";

const onWorkersBuilds = process.env.WORKERS_CI === "1";
const insideOpenNext = process.env.NEXT_PRIVATE_STANDALONE === "true";
const command = onWorkersBuilds && !insideOpenNext ? "opennextjs-cloudflare build" : "next build";

if (onWorkersBuilds) console.log(`[build] Workers Builds → ${command}`);

// `shell` so the local bins on PATH (npm run puts node_modules/.bin there)
// resolve the same way on Linux CI and on Windows.
const result = spawnSync(command, { stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
