#!/usr/bin/env node
/**
 * Push the Worker's runtime secrets from .env.local to Cloudflare in one call.
 *
 *   node scripts/push-worker-secrets.mjs            # upload
 *   node scripts/push-worker-secrets.mjs --dry-run  # list what would be sent
 *
 * Secrets never touch disk outside .env.local and are never printed: the JSON
 * goes to `wrangler secret bulk` on stdin. Re-run it after rotating a key.
 *
 * Wrangler must be logged into the account in wrangler.jsonc (`account_id`);
 * check with `npx wrangler whoami`. Public NEXT_PUBLIC_* values are NOT sent —
 * they are build-time config in .env.production. Non-secret runtime config
 * (R2_ACCOUNT_ID, R2_BUCKET, R2_PUBLIC_BASE_URL) is in wrangler.jsonc `vars`.
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const REQUIRED = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_WEBHOOK_SECRET",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
];
/** Sent only when set: extra fixed chat IDs for order alerts. */
const OPTIONAL = ["TELEGRAM_CHAT_ID"];

function parseEnv(text) {
  const out = {};
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    const quoted = /^(["']).*\1$/.test(value);
    if (quoted) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, ""); // dotenv-style trailing comment
    out[m[1]] = value;
  }
  return out;
}

let env;
try {
  env = parseEnv(readFileSync(".env.local", "utf8"));
} catch {
  console.error("Could not read .env.local — run this from the project root.");
  process.exit(1);
}

const missing = REQUIRED.filter((k) => !env[k]);
if (missing.length) {
  console.error(`Missing in .env.local: ${missing.join(", ")}`);
  process.exit(1);
}

const secrets = Object.fromEntries(
  [...REQUIRED, ...OPTIONAL.filter((k) => env[k])].map((k) => [k, env[k]]),
);

console.log(`Secrets to upload: ${Object.keys(secrets).join(", ")}`);
if (process.argv.includes("--dry-run")) process.exit(0);

// shell: true is what lets Windows run npx.cmd; the arguments are fixed.
const result = spawnSync("npx wrangler secret bulk", {
  input: JSON.stringify(secrets),
  stdio: ["pipe", "inherit", "inherit"],
  shell: true,
});
process.exit(result.status ?? 1);
