"use server";

import { z } from "zod";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { requireAdmin } from "@/lib/auth/dal";
import { isR2Prefix, r2Bucket, r2Client, r2PublicUrl, type R2Prefix } from "@/lib/r2";
import { IMAGE_CACHE_CONTROL, MAX_UPLOAD_BYTES } from "@/lib/media-limits";
import { MAX_AUDIO_BYTES } from "@/lib/sections";

/**
 * Hand the browser short-lived permission to PUT a handful of objects into R2.
 *
 * ## This is where RLS went
 *
 * Uploads used to go browser → Supabase Storage directly, and the storage
 * policies decided who could write where:
 *
 *   product-images   INSERT  authenticated AND is_admin()
 *   custom-artwork   INSERT  authenticated OR anon      (any visitor)
 *
 * R2 has no per-user auth — a presigned URL is bearer permission to write that
 * one key. So those two rules are re-implemented here, deliberately as the
 * same split rather than a simpler "admins only" (which would break customers
 * uploading artwork for a custom request) or a simpler "anyone" (which would
 * let a visitor overwrite catalogue photos).
 *
 * ## What a signature is scoped to
 *
 * One exact key, one exact content type, one exact byte length, for five
 * minutes. Not a prefix, not a wildcard, not an open-ended body. Every one of
 * those is part of the signature, so a caller cannot widen any of them after
 * the fact — a request that differs is rejected as unsigned rather than
 * quietly accepted.
 *
 * Bear in mind what this endpoint is: an UNAUTHENTICATED write into the shop's
 * storage, because that is what customer artwork requires. Everything below is
 * about keeping that door exactly as wide as it has to be.
 */

/**
 * The failing field(s), short enough to put in a toast.
 *
 * Deliberately paths and codes only, never the received value: this runs on
 * input from an unauthenticated caller, and echoing it back into the admin's
 * UI would be a way to get attacker-chosen text onto their screen.
 */
function describeIssues(error: z.ZodError): string {
  return [...new Set(error.issues.map((i) => i.path.filter((p) => typeof p === "string").join(".") || "root"))]
    .slice(0, 3)
    .join(",");
}

const MAX_KEYS = 8;
/** Long enough for a slow upload on bad mobile data, short enough to not linger. */
const EXPIRES_SECONDS = 300;

/**
 * What may be stored, as an allowlist rather than a pattern.
 *
 * This was `image/*` and that was a stored-XSS hole: it admits
 * `image/svg+xml`, and an SVG is a script document. It would have been served
 * from media.rofoof.net and opened directly — the admin's own orders board
 * links straight to artwork with `target="_blank"` — so a customer could have
 * had script running in the admin's browser just by "uploading a design".
 *
 * Raster formats only. The point is not "image/*" — that admits
 * `image/svg+xml`, and an SVG is a script document — but it must still be
 * wider than what the encoder normally emits.
 *
 * `lib/webp.ts` converts to WebP and falls back to JPEG, so almost everything
 * arrives as one of the first two. But it deliberately passes the ORIGINAL
 * through when the canvas cannot decode it at all, on the stated grounds that
 * losing a customer's artwork is worse than storing it fat — and on the phones
 * this shop runs on that original is routinely HEIC. A three-type list quietly
 * broke that path and turned "we kept your file" into a failed upload.
 *
 * None of these can execute; SVG and anything XML stay out.
 *
 * ENFORCED, not advisory: the content type is signed into the URL (see
 * `signableHeaders` below), so a caller cannot declare one type here and
 * upload another.
 */
const ALLOWED_CONTENT_TYPES = [
  "image/webp",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/avif",
  "image/heic",
  "image/heif",
  "image/bmp",
  "image/tiff",
] as const;

/**
 * Object keys the browser may ask to sign.
 *
 * `prefix/segments/name.ext`, where the prefix is one of the two known
 * buckets. The shape is pinned so a crafted key cannot escape its prefix
 * (`..`), hide a path (a leading slash), or land somewhere the public URL
 * builder would mangle.
 */
const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,200}$/;

/**
 * And it must end in one of the extensions we actually store.
 *
 * Belt to the content-type allowlist's braces, because that allowlist alone is
 * NOT sufficient: the presigner does not sign `content-type` (the signature
 * covers content-length, host and if-none-match), so a caller can declare
 * `image/webp` here and then PUT with `Content-Type: image/svg+xml`. R2 stores
 * and serves whatever it is sent — verified against the live bucket.
 *
 * So the real defence against an SVG executing is the Content-Security-Policy
 * and nosniff headers on the media origin, set as a Cloudflare response-header
 * rule on media.rofoof.net. This check is the cheap second layer: it keeps the
 * key namespace honest, so nothing is ever addressable as `…/evil.svg`.
 */
const ALLOWED_EXT_RE = /\.(webp|jpe?g|png|gif|avif|heic|heif|bmp|tiff?)$/i;

const schema = z.object({
  prefix: z.string().refine(isR2Prefix, "unknown bucket"),
  parts: z
    .array(
      z.object({
        key: z.string().min(1).max(220),
        /**
         * Signed into the URL, so the upload must be exactly this many bytes.
         *
         * Without it a presigned PUT accepts a body of any size, and this
         * endpoint is open to anonymous callers — one request could have
         * written gigabytes into the bucket and spent the free tier the whole
         * migration existed to get back under. The cap is the same one the
         * browser encoder already enforces on its input.
         */
        size: z.number().int().positive().max(MAX_UPLOAD_BYTES),
      }),
    )
    .min(1)
    .max(MAX_KEYS),
  contentType: z.enum(ALLOWED_CONTENT_TYPES),
});

export type SignUploadResult =
  | {
      ok: true;
      urls: { key: string; uploadUrl: string; publicUrl: string }[];
      /**
       * The signature only permits CREATING these keys, never replacing one.
       * The caller must send `If-None-Match: *` — it is part of the signature,
       * so omitting it fails the request rather than bypassing the condition.
       */
      createOnly: boolean;
    }
  | { ok: false; error: string };

export async function signUploadUrlsAction(input: {
  prefix: string;
  parts: { key: string; size: number }[];
  contentType: string;
}): Promise<SignUploadResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    // Name the field. A bare "invalid_input" from a schema this wide is
    // undebuggable from the browser — it was, and finding out which rule had
    // tripped meant guessing. The issue list also goes to the server log,
    // where the received value is safe to look at.
    console.error("[upload] rejected:", JSON.stringify(parsed.error.issues));
    return { ok: false, error: `invalid_input:${describeIssues(parsed.error)}` };
  }
  const { prefix, parts, contentType } = parsed.data;

  // The product catalogue is admin-only; customer artwork is open, exactly as
  // the storage policies had it. requireAdmin() throws, so a non-admin asking
  // for a catalogue key never reaches the signer.
  const isCatalogue = (prefix as R2Prefix) === "product-images";
  if (isCatalogue) await requireAdmin();

  /**
   * Anonymous uploads may create, never overwrite.
   *
   * Supabase defaulted to `upsert: false`, so a PUT at an existing path simply
   * failed. Plain S3 semantics are the opposite — a PUT replaces — which would
   * have quietly handed any visitor who learned a customer's artwork URL the
   * ability to replace that artwork. Signing the condition in restores the old
   * behaviour: R2 answers 412 on the second write (verified against the live
   * bucket). The catalogue is exempt because it is admin-only and the editor
   * legitimately re-saves over its own keys.
   */
  const createOnly = !isCatalogue;

  // Every key must sit under the declared prefix. Checked after the auth gate
  // so a caller cannot probe which keys exist by watching error shapes.
  const scoped = parts.map((p) => ({ ...p, key: `${prefix}/${p.key.replace(/^\/+/, "")}` }));
  if (
    !scoped.every(
      (p) =>
        KEY_RE.test(p.key) &&
        ALLOWED_EXT_RE.test(p.key) &&
        !p.key.includes("..") &&
        p.key.startsWith(`${prefix}/`),
    )
  ) {
    return { ok: false, error: "invalid_key" };
  }

  const client = r2Client();
  const Bucket = r2Bucket();

  try {
    const urls = await Promise.all(
      scoped.map(async ({ key, size }) => ({
        key,
        // CacheControl is signed in, so the stored object carries it and a
        // returning shopper re-downloads nothing — these paths are immutable
        // (every one carries a UUID or timestamp). See lib/webp.ts.
        uploadUrl: await getSignedUrl(
          client,
          new PutObjectCommand({
            Bucket,
            Key: key,
            ContentType: contentType,
            ContentLength: size,
            CacheControl: `public, max-age=${IMAGE_CACHE_CONTROL}, immutable`,
            ...(createOnly ? { IfNoneMatch: "*" } : {}),
          }),
          {
            expiresIn: EXPIRES_SECONDS,
            /**
             * Put `content-type` INTO the signature.
             *
             * Without this the presigner signs only
             * `content-length;host;if-none-match`, so the allowlist above is
             * advisory: a caller declares `image/webp`, PUTs
             * `Content-Type: image/svg+xml`, and R2 stores and serves an
             * executable document. That was verified against the live bucket,
             * and so is this fix — the same spoof now comes back 403.
             *
             * Every part of one upload shares a content type: `toWebpVariants`
             * abandons the whole ladder unless each variant encodes to the same
             * format as the full-size file, so signing one type for all of them
             * cannot wedge a legitimate upload.
             */
            signableHeaders: new Set(["content-type"]),
          },
        ),
        publicUrl: r2PublicUrl(key),
      })),
    );
    return { ok: true, urls, createOnly };
  } catch (error) {
    console.error("[upload] presign failed:", error);
    return { ok: false, error: "presign_failed" };
  }
}

/**
 * Permission to store one mp3: a section's music (lib/sections.ts).
 *
 * Its own action rather than one more type on the list above, because that list
 * is what any visitor may send. This is admin-only from the first line, and the
 * caller chooses nothing but the length: the key is made here, under the
 * catalogue's prefix, and the content type is fixed and signed like every other.
 */
export async function signAudioUploadAction(input: {
  size: number;
}): Promise<{ ok: true; uploadUrl: string; publicUrl: string } | { ok: false; error: string }> {
  await requireAdmin();
  const parsed = z.object({ size: z.number().int().positive().max(MAX_AUDIO_BYTES) }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };

  const key = `product-images/audio/${crypto.randomUUID()}.mp3`;
  try {
    const uploadUrl = await getSignedUrl(
      r2Client(),
      new PutObjectCommand({
        Bucket: r2Bucket(),
        Key: key,
        ContentType: "audio/mpeg",
        ContentLength: parsed.data.size,
        CacheControl: `public, max-age=${IMAGE_CACHE_CONTROL}, immutable`,
      }),
      { expiresIn: EXPIRES_SECONDS, signableHeaders: new Set(["content-type"]) },
    );
    return { ok: true, uploadUrl, publicUrl: r2PublicUrl(key) };
  } catch (error) {
    console.error("[upload] audio presign failed:", error);
    return { ok: false, error: "presign_failed" };
  }
}
