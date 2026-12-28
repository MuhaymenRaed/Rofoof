import { createECDH } from "node:crypto";

/**
 * The two standards behind a web notification: RFC 8291 seals the text so that
 * only the browser it is for can read it, RFC 8292 signs the delivery so its
 * push service knows whose it is. Done with the platform's own crypto because
 * the usual package (`web-push`) sends through Node's https module, which is
 * not how a Worker sends.
 */

const text = new TextEncoder();
type Bytes = Uint8Array<ArrayBuffer>;

const base64url = (b: Uint8Array | ArrayBuffer) => Buffer.from(b as Uint8Array).toString("base64url");
const bytes = (s: string): Bytes => new Uint8Array(Buffer.from(s, "base64url"));

function join(...parts: Uint8Array[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

async function hkdf(from: Bytes, salt: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey("raw", from, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, length * 8));
}

/* -------------------------------- the envelope ------------------------------- */

const ECDH = { name: "ECDH", namedCurve: "P-256" };

/** What a browser hands over with its address, both base64url. */
export interface DeviceKeys {
  p256dh: string;
  auth: string;
}

export async function seal({ p256dh, auth }: DeviceKeys, message: string): Promise<Bytes> {
  const theirs = bytes(p256dh);
  // A new pair for every message, and only its public half travels.
  const pair = (await crypto.subtle.generateKey(ECDH, false, ["deriveBits"])) as CryptoKeyPair;
  const ours = new Uint8Array((await crypto.subtle.exportKey("raw", pair.publicKey)) as ArrayBuffer);
  const shared = await crypto.subtle.deriveBits(
    { name: "ECDH", public: await crypto.subtle.importKey("raw", theirs, ECDH, false, []) },
    pair.privateKey,
    256,
  );
  const secret = await hkdf(new Uint8Array(shared), bytes(auth), join(text.encode("WebPush: info\0"), theirs, ours), 32);

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const [key, iv] = await Promise.all([
    hkdf(secret, salt, text.encode("Content-Encoding: aes128gcm\0"), 16),
    hkdf(secret, salt, text.encode("Content-Encoding: nonce\0"), 12),
  ]);
  const aes = await crypto.subtle.importKey("raw", key, "AES-GCM", false, ["encrypt"]);
  // The 2 marks the last record, and here the only one.
  const sealed = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, aes, join(text.encode(message), Uint8Array.of(2)));
  // Its header: the salt, the record size (4096), then our public key.
  return join(salt, Uint8Array.of(0, 0, 16, 0, ours.length), ours, new Uint8Array(sealed));
}

/* ------------------------------- the signature ------------------------------- */

/** Who to write to about these deliveries, as the standard asks. */
const SUBJECT = "https://www.rofoof.net";
const HOUR = 60 * 60 * 1000;
/** How many keys the P-256 curve has. */
const ORDER = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");

export interface Signer {
  /** what browsers are told to expect deliveries from */
  publicKey: string;
  /** the Authorization header for one push service */
  authorize: (origin: string) => Promise<string>;
}

/**
 * The shop's signing key, worked out from a secret the server already has, so
 * there is no second one to set up or lose. A changed secret makes a new key;
 * each phone notices on its next visit and signs up again.
 */
export async function makeSigner(secret: string): Promise<Signer> {
  // 48 bytes for a 32-byte key: the remainder then favours no key over another.
  const seed = await hkdf(text.encode(secret), text.encode("rofoof"), text.encode("web push signing key, v1"), 48);
  const one = BigInt(1);
  const d = ((BigInt("0x" + Buffer.from(seed).toString("hex")) % (ORDER - one)) + one).toString(16).padStart(64, "0");
  const curve = createECDH("prime256v1");
  curve.setPrivateKey(d, "hex");
  const point = curve.getPublicKey();
  const publicKey = base64url(point);
  const key = await crypto.subtle.importKey(
    "jwk",
    {
      kty: "EC",
      crv: "P-256",
      d: base64url(Buffer.from(d, "hex")),
      x: base64url(point.subarray(1, 33)),
      y: base64url(point.subarray(33)),
    },
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );

  const tokens = new Map<string, { value: string; until: number }>();
  return {
    publicKey,
    async authorize(origin) {
      let token = tokens.get(origin);
      if (!token || token.until < Date.now()) {
        const now = Date.now();
        const part = (o: object) => base64url(text.encode(JSON.stringify(o)));
        const head = `${part({ typ: "JWT", alg: "ES256" })}.${part({
          aud: origin,
          exp: Math.floor((now + 12 * HOUR) / 1000),
          sub: SUBJECT,
        })}`;
        const signature = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text.encode(head));
        token = { value: `${head}.${base64url(signature)}`, until: now + 6 * HOUR };
        tokens.set(origin, token);
      }
      return `vapid t=${token.value}, k=${publicKey}`;
    },
  };
}
