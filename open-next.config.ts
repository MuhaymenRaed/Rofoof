import { defineCloudflareConfig } from "@opennextjs/cloudflare";

/**
 * OpenNext adapter config for Cloudflare Workers.
 *
 * Deliberately no incremental cache, tag cache or queue: every request renders
 * fresh against Supabase. That is the only setup where the app's ~100
 * revalidateTag/revalidatePath calls are trivially correct — with an R2
 * incremental cache but no tag cache, an admin's price or stock change would
 * keep serving the old page until it expired on its own.
 *
 * If load ever calls for caching, add all three together (R2 incremental
 * cache + D1 tag cache + Durable Object queue) — see
 * https://opennext.js.org/cloudflare/caching and docs/deploy-cloudflare.md.
 */
export default defineCloudflareConfig({});
