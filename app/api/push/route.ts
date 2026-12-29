import { z } from "zod";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deliver, getPushKey, helloMessage } from "@/lib/push/send";
import { pushUrl } from "@/lib/push/hosts";

/**
 * Where a phone signs up for notifications, keeps its details right, and signs
 * off. The browser side is lib/push-client.ts and public/sw.js.
 */

const answer = (body: object, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** A phone is tied to whoever's session asks, so only our own pages may ask. */
const fromHere = (request: Request) => (request.headers.get("sec-fetch-site") ?? "same-origin") === "same-origin";

const key = (shape: RegExp) =>
  z
    .string()
    .transform((s) => s.replace(/=+$/, ""))
    .pipe(z.string().regex(shape));

const endpoint = z.string().min(20).max(1000);
const signUp = z.object({
  endpoint: endpoint.refine((s) => pushUrl(s) !== null),
  keys: z.object({ p256dh: key(/^[\w-]{80,100}$/), auth: key(/^[\w-]{16,40}$/) }),
  // Left out when the browser renews its address by itself, with no page open.
  lang: z.enum(["ar", "en"]).optional(),
  installed: z.boolean().optional(),
  /** orders placed on this phone without an account (lib/device-orders.ts) */
  orders: z
    .array(z.object({ code: z.string().trim().min(3).max(40), phone: z.string().trim().min(4).max(25) }))
    .max(5)
    .optional(),
  /** the address this one takes the place of */
  old: endpoint.optional(),
  /** just turned on: send the first one, and turn away a phone it can never reach */
  hello: z.boolean().optional(),
});

/** The key a browser signs up with; null while notifications aren't set up. */
export async function GET() {
  const found = await getPushKey().catch((e) => {
    console.error("[push] no key:", e);
    return null;
  });
  return answer({ key: found });
}

export async function POST(request: Request) {
  if (!fromHere(request)) return answer({ error: "forbidden" }, 403);
  const parsed = signUp.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return answer({ error: "invalid_input" }, 400);
  const { keys, lang, installed, orders, old, hello, ...address } = parsed.data;

  const supabase = await createSupabaseServerClient();
  const [{ data, error: unasked }, codes] = await Promise.all([
    supabase.auth.getUser(),
    orders &&
      Promise.all(
        // track_order() answers only when the code AND the phone match.
        orders.map(async (o) => {
          const { data: found } = await supabase.rpc("track_order", { p_code: o.code, p_phone: o.phone });
          return (found as { code?: string } | null)?.code ?? null;
        }),
      ),
  ]);
  // "Couldn't ask" is not "nobody is signed in". The phone tries again later
  // rather than being cut off from its account.
  if (unasked && isAuthRetryableFetchError(unasked)) return answer({ error: "unavailable" }, 503);

  const admin = createAdminClient();
  const replaced = old && old !== address.endpoint ? old : null;
  const before = replaced
    ? (await admin.from("push_subscriptions").select("lang, installed, order_codes").eq("endpoint", replaced).maybeSingle()).data
    : null;

  if (hello) {
    const to = lang ?? "ar";
    const greet = () => deliver({ ...address, ...keys, lang: to }, helloMessage(to));
    let outcome = await greet();
    if (outcome === "unreachable") outcome = await greet();
    // A push service having a bad minute is no reason to turn the phone away: it
    // is kept, and hears the next message. It used to be, and the customer had
    // to press again until one got through.
    if (outcome === "gone" || outcome === "refused") return answer({ error: outcome }, 502);
  }

  const { error } = await admin.from("push_subscriptions").upsert({
    ...before,
    ...address,
    ...keys,
    user_id: data.user?.id ?? null,
    ...(lang && { lang }),
    ...(installed !== undefined && { installed }),
    ...(codes && { order_codes: codes.filter((c) => c !== null) }),
    seen_at: new Date().toISOString(),
  });
  if (error) {
    console.error("[push] phone not saved:", error);
    return answer({ error: "unavailable" }, 503);
  }
  if (replaced) await admin.from("push_subscriptions").delete().eq("endpoint", replaced);
  return answer({ ok: true });
}

const trouble = z.object({
  step: z.enum(["ask", "worker", "key", "subscribe", "save"]),
  why: z.string().max(40).regex(/^[\w ]*$/),
});

/** Turning them on didn't work, and this is where it stopped: for our log only. */
export async function PATCH(request: Request) {
  if (!fromHere(request)) return answer({ error: "forbidden" }, 403);
  const parsed = trouble.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return answer({ error: "invalid_input" }, 400);
  const phone = /iPhone|iPad|Android|Windows|Macintosh/.exec(request.headers.get("user-agent") ?? "")?.[0] ?? "other";
  console.warn("[push] not turned on:", parsed.data.step, parsed.data.why, phone);
  return answer({ ok: true });
}

/** Turned off on the phone itself. Whoever holds the address is the phone. */
export async function DELETE(request: Request) {
  if (!fromHere(request)) return answer({ error: "forbidden" }, 403);
  const parsed = z.object({ endpoint }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return answer({ error: "invalid_input" }, 400);
  const { error } = await createAdminClient().from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  if (error) console.error("[push] phone not removed:", error);
  return answer({ ok: !error }, error ? 503 : 200);
}
