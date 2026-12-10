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
 *
 * WRONG ACCOUNT: a Workers Build only deploys if it runs in the Cloudflare
 * account pinned in wrangler.jsonc (the one that owns rofoof.net and the R2
 * bucket). In December 2026 the repo was also connected to a Worker named
 * `rofoof` in a second account, whose every build ran for minutes and then
 * failed in `wrangler deploy` with advice to change account_id — advice that
 * would send the shop's deploys to the wrong account. So that case stops here,
 * in a second, and says what is actually wrong. Workers Builds puts the
 * build's account in CLOUDFLARE_ACCOUNT_ID (Wrangler reads it for the same
 * check); where it isn't set, this does nothing.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const onWorkersBuilds = process.env.WORKERS_CI === "1";

if (onWorkersBuilds && process.env.CLOUDFLARE_ACCOUNT_ID) {
  const pinned = /"account_id"\s*:\s*"([0-9a-f]{32})"/.exec(readFileSync("wrangler.jsonc", "utf8"))?.[1];
  const here = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (pinned && here !== pinned) {
    console.error(
      [
        "",
        `[build] This build runs in Cloudflare account ${here},`,
        `[build] but the shop's Worker lives in account ${pinned} (wrangler.jsonc → account_id,`,
        "[build] the account that owns rofoof.net and the R2 bucket). Nothing built here can deploy.",
        "[build]",
        "[build] Do NOT change account_id. Disconnect the GitHub repository from the Worker in this",
        "[build] account (Workers & Pages → rofoof → Settings → Build), or delete that Worker.",
        "[build] See docs/deploy-cloudflare.md → \"One account only\".",
        "",
      ].join("\n"),
    );
    process.exit(1);
  }
}

const insideOpenNext = process.env.NEXT_PRIVATE_STANDALONE === "true";
const command = onWorkersBuilds && !insideOpenNext ? "opennextjs-cloudflare build" : "next build";

if (onWorkersBuilds) console.log(`[build] Workers Builds → ${command}`);

// `shell` so the local bins on PATH (npm run puts node_modules/.bin there)
// resolve the same way on Linux CI and on Windows.
const result = spawnSync(command, { stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
