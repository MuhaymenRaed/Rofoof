"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCatalog, useStoreActions } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { RetryImage } from "@/components/ui/retry-image";
import { Lightbox } from "@/components/ui/lightbox";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { BroochPiece, MedalPiece, PosterPiece, SheetPreview, SheetThumb } from "@/components/special/pieces";
import { KindMark } from "@/components/special/kind-mark";
import {
  Cart,
  Check,
  Copy,
  Droplet,
  Info,
  Plus,
  Tag,
  Trash,
  X,
} from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR, MANUAL_ORDER_COLOR } from "@/lib/products";
import {
  addToSheet,
  fillSheet,
  hasSizes,
  KIND_KEY,
  LEGACY_MIN_STICKERS,
  MAX_COPIES,
  MAX_DESIGNS,
  MAX_SHEETS,
  piecePrice,
  SHEET,
  sheetIssue,
  sheetPrice,
  sizeKey,
  sumCopies,
  TITLE_KEY,
  type PieceSize,
  type SpecialProduct,
} from "@/lib/special";
import { toWebpVariants, MAX_DIMENSION, MAX_UPLOAD_BYTES, type SizedResult, type WebpResult } from "@/lib/webp";
import { uploadImagePair } from "@/lib/upload-image";
import { prefersReducedMotion } from "@/lib/theme-swap";

type CSSVars = React.CSSProperties & Record<string, string>;

/** Uploads at once. Three keeps a phone on bad data moving without choking it. */
const UPLOAD_POOL = 3;

interface Artwork {
  id: string;
  full: WebpResult;
  variants: SizedResult[];
  preview: string;
}

interface Placed {
  art: string;
  copies: number;
}
interface Sheet {
  id: string;
  size: PieceSize;
  designs: Placed[];
}
interface Piece extends Placed {
  size: PieceSize;
}

const uid = () => crypto.randomUUID();

const FOOTER_BUTTON =
  "tap cta relative flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-2xl bg-[var(--c)] py-3.5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50";

/* -------------------------------- Artwork --------------------------------- */

/**
 * The customer's pictures for this request, converted in the browser the moment
 * they're picked (lib/webp.ts) and uploaded only when they press Add — so a
 * design tried and discarded never reaches the bucket.
 */
function useArtworks() {
  const [arts, setArts] = useState<Artwork[]>([]);
  const [converting, setConverting] = useState(false);
  const [tooBig, setTooBig] = useState(false);
  const live = useRef<Artwork[]>([]);
  useEffect(() => {
    live.current = arts;
  }, [arts]);
  useEffect(() => () => live.current.forEach((a) => URL.revokeObjectURL(a.preview)), []);

  const add = useCallback(async (files: File[], room: number): Promise<string[]> => {
    setTooBig(false);
    setConverting(true);
    const ids: string[] = [];
    try {
      for (const f of files.slice(0, room)) {
        if (!f.type.startsWith("image/") && f.type !== "") continue;
        if (f.size > MAX_UPLOAD_BYTES) {
          setTooBig(true);
          continue;
        }
        const { full, variants } = await toWebpVariants(f);
        const art: Artwork = {
          id: uid(),
          full,
          variants,
          // The smallest variant: a sheet can show thirty of these at once.
          preview: URL.createObjectURL((variants[0] ?? full).blob),
        };
        ids.push(art.id);
        // One at a time, so a preview appears as soon as its picture is ready
        // rather than all of them after the last.
        setArts((prev) => [...prev, art]);
      }
    } finally {
      setConverting(false);
    }
    return ids;
  }, []);

  const remove = useCallback((id: string) => {
    setArts((prev) => {
      const a = prev.find((x) => x.id === id);
      if (a) URL.revokeObjectURL(a.preview);
      return prev.filter((x) => x.id !== id);
    });
  }, []);

  const previewOf = useMemo(() => {
    const m = new Map(arts.map((a) => [a.id, a.preview]));
    return (id: string) => m.get(id) ?? "";
  }, [arts]);

  return { arts, add, remove, previewOf, converting, tooBig };
}

/* --------------------------------- Shell ---------------------------------- */

/**
 * The order window for one special product. Its title and its builder follow the
 * product's kind: sheets for stickers, pieces for brooches, medals and posters.
 *
 * On a phone it is a sheet rising from the bottom with its button always in
 * reach; from `lg` up it is a wide dialog with the preview beside the controls.
 */
export function SpecialModal({ product, onClose }: { product: SpecialProduct; onClose: () => void }) {
  const { t, lang, siteSettings } = useCatalog();
  const { addSpecialOrder, addCustomRequest, openCart } = useStoreActions();
  const { isAdmin, ready } = useAuth();
  const art = useArtworks();

  const legacy = !!product.legacy;
  const sticker = product.kind === "sticker" && !legacy;
  const name = lang === "ar" ? product.nameAr : product.nameEn || product.nameAr;
  const about = lang === "ar" ? product.descriptionAr : product.descriptionEn || product.descriptionAr;
  // The classic requests follow the shop's custom-work switch; the admin's own
  // products say for themselves whether they come waterproof.
  const canWaterproof =
    product.waterproofExtra !== null && (!legacy || siteSettings.waterproofCustomActive);

  const [sheets, setSheets] = useState<Sheet[]>(() => [{ id: uid(), size: "large", designs: [] }]);
  const [active, setActive] = useState(0);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [pieceSize, setPieceSize] = useState<PieceSize>("large");
  const [waterproof, setWaterproof] = useState(false);
  const [note, setNote] = useState("");
  const [zoom, setZoom] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closeArmed, setCloseArmed] = useState(false);
  const builderRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLDivElement>(null);
  /** admin: name the whole request's price instead of working it out */
  const [manualOn, setManualOn] = useState(false);
  const [manualPrice, setManualPrice] = useState("");

  /* ------------------------------ open / close ------------------------------ */

  const busy = progress !== null;
  const hasWork = art.arts.length > 0;
  // Leaving with pictures in the window throws them away, and on a phone the
  // backdrop is easy to brush. So the first try only asks.
  const requestClose = useCallback(() => {
    if (busy) return;
    if (hasWork && !closeArmed) {
      setCloseArmed(true);
      return;
    }
    onClose();
  }, [busy, hasWork, closeArmed, onClose]);

  useEffect(() => {
    if (!closeArmed) return;
    const id = window.setTimeout(() => setCloseArmed(false), 3500);
    return () => window.clearTimeout(id);
  }, [closeArmed]);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && zoom === null && requestClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose, zoom]);

  /* -------------------------------- editing -------------------------------- */

  /** Each new picture takes one place; more copies are the customer's to add. */
  async function addToSheets(files: File[]) {
    const ids = await art.add(files, MAX_DESIGNS - art.arts.length);
    if (ids.length === 0) return;
    setSheets((prev) => {
      const next = [...prev];
      let at = Math.min(active, next.length - 1);
      const queue = [...ids];
      // Each design needs at least one place, so a sheet takes at most as many
      // as it holds; the rest go onto new sheets of the same size. Fifty
      // pictures become two large sheets without the customer doing the sums.
      while (queue.length > 0) {
        const sheet = next[at];
        const room = SHEET[sheet.size].capacity - sheet.designs.length;
        const take = queue.splice(0, Math.max(0, room));
        if (take.length > 0) {
          const added = take.map((id) => ({ art: id, copies: 1 }));
          next[at] = { ...sheet, designs: addToSheet(sheet.designs, added, sheet.size) };
        }
        if (queue.length === 0) break;
        if (at + 1 < next.length) at += 1;
        else if (next.length < MAX_SHEETS) {
          next.push({ id: uid(), size: sheet.size, designs: [] });
          at = next.length - 1;
        } else break;
      }
      return next;
    });
  }

  async function addToPieces(files: File[]) {
    const ids = await art.add(files, MAX_DESIGNS - art.arts.length);
    setPieces((prev) => [...prev, ...ids.map((id) => ({ art: id, copies: 1, size: pieceSize }))]);
  }

  /** From the footer the builder may be a screen away: go where the pictures land. */
  function addFirst(files: File[]) {
    void (sticker ? addToSheets : addToPieces)(files);
    builderRef.current?.scrollIntoView({ block: "start", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  /** Bring up the sheet that needs more, at the place where more is added. */
  function showShort(s: Sheet) {
    setActive(sheets.indexOf(s));
    countRef.current?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  /** Drop artwork nothing uses any more, so it isn't uploaded for nothing. */
  function releaseUnused(nextSheets: Sheet[], nextPieces: Piece[]) {
    const used = new Set([
      ...nextSheets.flatMap((s) => s.designs.map((d) => d.art)),
      ...nextPieces.map((p) => p.art),
    ]);
    for (const a of art.arts) if (!used.has(a.id)) art.remove(a.id);
  }

  /* --------------------------------- prices --------------------------------- */

  const autoTotal = sticker
    ? sheets.reduce(
        (s, sh) => s + (sh.designs.length ? sheetPrice(product, sh.size, waterproof, sumCopies(sh.designs)) : 0),
        0,
      )
    : pieces.reduce((s, p) => s + piecePrice(product, waterproof, p.size) * (legacy ? 1 : p.copies), 0);
  // Offered only once auth has resolved, so it can't flash up for a customer.
  // An empty box is an admin who hasn't typed yet, not a price of zero.
  const canPriceManually = ready && isAdmin;
  const manual = canPriceManually && manualOn && /^\d+$/.test(manualPrice) ? Number(manualPrice) : null;
  const total = manual ?? autoTotal;

  const readySheets = sheets.filter((s) => s.designs.length > 0);
  /** Nothing to sell yet: the button at the foot asks for pictures first. */
  const empty = sticker ? readySheets.length === 0 : pieces.length === 0;
  const sheetsOk = readySheets.length > 0 && readySheets.every((s) => sheetIssue(s.size, sumCopies(s.designs)) === null);
  /** The first sheet that can't be printed yet, for having too few on it. */
  const short = readySheets.find((s) => sheetIssue(s.size, sumCopies(s.designs)) === "under");
  const legacyShort = legacy && product.kind === "sticker" ? Math.max(0, LEGACY_MIN_STICKERS - pieces.length) : 0;
  const canSend =
    !art.converting &&
    !busy &&
    (sticker ? sheetsOk : pieces.length > 0 && legacyShort === 0) &&
    (!manualOn || manual !== null);

  /* --------------------------------- submit --------------------------------- */

  async function submit() {
    if (!canSend) return;
    setError(null);
    const usedIds = sticker
      ? [...new Set(readySheets.flatMap((s) => s.designs.map((d) => d.art)))]
      : pieces.map((p) => p.art);
    const used = art.arts.filter((a) => usedIds.includes(a.id));
    setProgress({ done: 0, of: used.length });
    try {
      const urls = new Map<string, string>();
      const queue = [...used];
      const worker = async () => {
        for (let a = queue.shift(); a; a = queue.shift()) {
          const res = await uploadImagePair({
            bucket: "custom-artwork",
            base: `${crypto.randomUUID()}-special`,
            image: a,
            maxDimension: MAX_DIMENSION,
          });
          if (!res.ok) throw new Error(res.error);
          urls.set(a.id, res.url);
          setProgress((p) => (p ? { ...p, done: p.done + 1 } : p));
        }
      };
      await Promise.all(Array.from({ length: Math.min(UPLOAD_POOL, used.length) }, worker));
      const url = (id: string) => urls.get(id)!;

      if (legacy && product.kind !== "medal") {
        addCustomRequest({
          type: product.kind,
          images: pieces.map((p) => url(p.art)),
          description: note.trim(),
          waterproof: waterproof && canWaterproof,
          unitPrice: piecePrice(product, waterproof && canWaterproof),
          manualTotal: manual,
        });
      } else {
        addSpecialOrder({
          specialId: product.id,
          kind: product.kind,
          nameAr: product.nameAr,
          nameEn: product.nameEn,
          cover: url(usedIds[0]),
          waterproof: waterproof && canWaterproof,
          note: note.trim(),
          manualTotal: manual,
          ...(sticker
            ? {
                sheets: readySheets.map((s) => ({
                  size: s.size,
                  designs: s.designs.map((d) => ({ url: url(d.art), copies: d.copies })),
                })),
              }
            : {
                designs: pieces.map((p) => ({
                  url: url(p.art),
                  copies: p.copies,
                  ...(hasSizes(product.kind) ? { size: p.size } : {}),
                })),
              }),
        });
      }
      onClose();
      openCart();
    } catch (err) {
      console.error("[special] upload failed:", err);
      setError(t("custom.uploadFailed"));
    } finally {
      setProgress(null);
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-4">
      <div onClick={requestClose} className="backdrop-in absolute inset-0 bg-black/60" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={t(TITLE_KEY[product.kind])}
        style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
        className="relative z-10 flex max-h-[93dvh] w-full animate-pop flex-col overflow-hidden rounded-t-3xl border border-line-2 bg-surface shadow-2xl sm:max-h-[90vh] sm:max-w-2xl sm:rounded-3xl lg:max-w-4xl"
      >
        <div aria-hidden="true" className="h-1.5 shrink-0 bg-[linear-gradient(90deg,#7e22ce,var(--c))]" />

        {/* Header */}
        <header className="flex shrink-0 items-center gap-3 border-b border-line-2 px-5 py-3.5 sm:px-6">
          <KindMark kind={product.kind} />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-base font-black text-ink">{t(TITLE_KEY[product.kind])}</h2>
            <p className="truncate text-[11px] font-semibold text-ink-3">{name}</p>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t("aria.close")}
            className="tap grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-2 transition hover:bg-surface-2"
          >
            <X size={18} />
          </button>
        </header>

        {closeArmed && (
          <p role="status" className="shrink-0 animate-settle bg-amber-500/12 px-5 py-2.5 text-center text-xs font-bold text-amber-700 dark:text-amber-400">
            {t("special.leave")}
          </p>
        )}

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {/* The admin's samples and words come first: they are what the
              customer is ordering "in the light of". */}
          {product.samples.length > 0 && (
            <div className="mb-5">
              <p className="mb-2 text-xs font-bold text-ink-2">{t("special.samples")}</p>
              <div className="no-scrollbar -mx-5 flex gap-2.5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
                {product.samples.map((src, i) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setZoom(i)}
                    aria-label={`${t("special.samples")} ${i + 1}`}
                    className="tap relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-line-2 bg-surface-2 transition hover:border-[var(--c)] sm:h-28 sm:w-28"
                  >
                    <RetryImage src={src} alt="" fill sizes="112px" className="object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
          {about && (
            <div className="mb-5 rounded-2xl border border-line-2 bg-surface-2/50 px-4 py-3">
              <p className="mb-1 text-[11px] font-bold text-ink-3">{t("special.about")}</p>
              <p className="whitespace-pre-line text-[13px] leading-relaxed text-ink-2">{about}</p>
            </div>
          )}

          <div ref={builderRef} className="scroll-mt-4">
            {sticker ? (
              <StickerBuilder
                product={product}
                waterproof={waterproof}
                sheets={sheets}
                active={Math.min(active, sheets.length - 1)}
                countRef={countRef}
                onActive={setActive}
                previewOf={art.previewOf}
                converting={art.converting}
                onFiles={addToSheets}
                onChange={(next) => {
                  setSheets(next);
                  releaseUnused(next, pieces);
                }}
              />
            ) : (
              <PieceBuilder
                product={product}
                pieces={pieces}
                size={pieceSize}
                previewOf={art.previewOf}
                converting={art.converting}
                legacyShort={legacyShort}
                onFiles={addToPieces}
                onSizeAll={(s) => {
                  setPieceSize(s);
                  setPieces((prev) => prev.map((p) => ({ ...p, size: s })));
                }}
                onChange={(next) => {
                  setPieces(next);
                  releaseUnused(sheets, next);
                }}
              />
            )}
          </div>

          {art.tooBig && (
            <p className="mt-3 text-[11px] font-bold text-amber-600">{t("custom.tooBig")}</p>
          )}
          {art.arts.length >= MAX_DESIGNS && (
            <p className="mt-3 text-[11px] font-bold text-amber-600">
              {t("special.maxDesigns").replace("{n}", String(MAX_DESIGNS))}
            </p>
          )}

          <div className="mt-5 space-y-3">
            {canWaterproof && (
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line-2 bg-surface-2/50 px-4 py-3">
                <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                  <Droplet size={16} style={{ color: CUSTOM_ORDER_COLOR }} />
                  {t("product.waterproofOption")}
                  {(product.waterproofExtra ?? 0) > 0 && (
                    <span className="text-[11px] font-bold text-ink-3">
                      (+{formatPrice(product.waterproofExtra ?? 0, lang)}{" "}
                      {t(sticker ? "special.perSheet" : "special.perPiece")})
                    </span>
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={waterproof}
                  onChange={(e) => setWaterproof(e.target.checked)}
                  style={{ "--check-accent": CUSTOM_ORDER_COLOR } as CSSVars}
                  className="h-5 w-5"
                />
              </label>
            )}
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("special.note")}</span>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                maxLength={1000}
                placeholder={t("special.notePlaceholder")}
                className="dash-input h-auto resize-none py-2.5"
              />
            </label>

            {/* Admin only. place_order() checks is_admin() again before it
                honours the number, so hiding this is a convenience, not the
                lock. */}
            {canPriceManually && (
              <div
                className="rounded-2xl border p-4"
                style={{
                  borderColor: `color-mix(in srgb, ${MANUAL_ORDER_COLOR} 35%, transparent)`,
                  background: `color-mix(in srgb, ${MANUAL_ORDER_COLOR} 7%, var(--surface))`,
                }}
              >
                <label className="flex cursor-pointer items-start justify-between gap-3">
                  <span>
                    <span className="flex items-center gap-1.5 text-[13px] font-bold" style={{ color: MANUAL_ORDER_COLOR }}>
                      <Tag size={14} />
                      {t("custom.manualPrice")}
                      <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-black text-ink-3">
                        {t("custom.manualPriceAdmin")}
                      </span>
                    </span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-ink-3">{t("custom.manualPriceHint")}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={manualOn}
                    onChange={(e) => setManualOn(e.target.checked)}
                    style={{ "--check-accent": MANUAL_ORDER_COLOR } as CSSVars}
                    className="mt-0.5 h-5 w-5 shrink-0"
                  />
                </label>
                {manualOn && (
                  <label className="mt-3 block">
                    <span className="mb-1.5 block text-xs font-bold text-ink-2">{t("custom.manualPriceLabel")}</span>
                    <input
                      value={manualPrice}
                      // Digits only: it lands in an int column.
                      onChange={(e) => setManualPrice(e.target.value.replace(/\D/g, "").slice(0, 9))}
                      inputMode="numeric"
                      dir="ltr"
                      placeholder={t("manual.pricePlaceholder")}
                      className="dash-input text-start font-bold"
                    />
                  </label>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Always in reach: the total and the one thing to press. */}
        <footer className="shrink-0 border-t border-line-2 bg-surface px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5 sm:px-6">
          {error && (
            <p role="alert" className="mb-2.5 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
              {error}
            </p>
          )}
          <div className="flex items-center gap-4">
            <div className="shrink-0">
              <p className="text-[10px] font-bold text-ink-3">
                {manual !== null ? t("custom.manualPriceApplied") : t("special.total")}
                {manual !== null && <s className="ms-1.5 tabular-nums">{formatPrice(autoTotal, lang)}</s>}
              </p>
              <p
                className="text-lg font-black tabular-nums"
                style={{ color: manual !== null ? MANUAL_ORDER_COLOR : CUSTOM_ORDER_COLOR }}
              >
                {formatPrice(total, lang)}
              </p>
            </div>
            {empty && !art.converting ? (
              <PickButton onFiles={addFirst} className={FOOTER_BUTTON}>
                <Plus size={17} />
                {t("custom.addImages")}
              </PickButton>
            ) : short && !art.converting ? (
              // Says what is missing and goes there, instead of a dead button.
              <button type="button" onClick={() => showShort(short)} className={FOOTER_BUTTON}>
                {t("special.addMore").replace("{n}", String(SHEET[short.size].min - sumCopies(short.designs)))}
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={!canSend} className={FOOTER_BUTTON}>
                {progress ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 origin-[left] bg-black/20 transition-transform duration-300 rtl:origin-[right]"
                      style={{ transform: `scaleX(${progress.done / Math.max(1, progress.of)})` }}
                    />
                    <span className="relative">
                      {t("custom.sending")} {progress.done}/{progress.of}
                    </span>
                  </>
                ) : art.converting ? (
                  t("special.converting")
                ) : (
                  <>
                    <Cart size={17} />
                    {t("custom.addToCart")}
                  </>
                )}
              </button>
            )}
          </div>
        </footer>
      </section>

      {zoom !== null && (
        <Lightbox images={product.samples} index={zoom} onIndex={setZoom} onClose={() => setZoom(null)} alt={name} />
      )}
    </div>,
    document.body,
  );
}

/* ------------------------------ Shared pieces ------------------------------ */

function HintBox({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-2xl border border-[color-mix(in_srgb,var(--c)_30%,transparent)] bg-[color-mix(in_srgb,var(--c)_7%,var(--surface))] px-3.5 py-2.5 text-[11px] font-semibold leading-relaxed text-ink-2">
      <Info size={14} className="mt-0.5 shrink-0 text-[var(--c)]" />
      <span>{children}</span>
    </p>
  );
}

/** A button that opens the phone's pictures. */
function PickButton({
  onFiles,
  disabled,
  className,
  children,
}: {
  onFiles: (files: File[]) => void;
  disabled?: boolean;
  className: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length > 0) onFiles(files);
        }}
      />
      <button type="button" onClick={() => ref.current?.click()} disabled={disabled} className={className}>
        {children}
      </button>
    </>
  );
}

function AddTile({
  onFiles,
  converting,
  className,
}: {
  onFiles: (files: File[]) => void;
  converting: boolean;
  className: string;
}) {
  const { t } = useCatalog();
  return (
    <PickButton
      onFiles={onFiles}
      disabled={converting}
      className={`tap grid place-items-center border-2 border-dashed border-[color-mix(in_srgb,var(--c)_45%,transparent)] bg-[color-mix(in_srgb,var(--c)_5%,var(--surface))] p-2 text-center text-[11px] font-bold text-[var(--c)] transition hover:border-[var(--c)] disabled:opacity-50 ${className}`}
    >
      <span className="grid place-items-center gap-1">
        <Plus size={20} />
        {t(converting ? "special.converting" : "custom.addImages")}
      </span>
    </PickButton>
  );
}

function SizeToggle<T extends string>({
  value,
  onChange,
  options,
  small,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string; price?: string; note?: string }[];
  small?: boolean;
}) {
  return (
    <div role="radiogroup" className="grid grid-cols-2 gap-2">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`tap rounded-2xl border text-start transition ${small ? "px-2.5 py-1.5" : "px-3.5 py-3"} ${
              on
                ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_10%,var(--surface))]"
                : "border-line bg-surface hover:border-[var(--c)]"
            }`}
          >
            <span className={`flex items-center justify-between gap-1.5 font-extrabold ${small ? "text-[10px]" : "text-[13px]"} ${on ? "text-[var(--c)]" : "text-ink"}`}>
              {o.label}
              {on && <Check size={small ? 11 : 14} />}
            </span>
            {o.price && (
              <span className={`block font-black tabular-nums ${small ? "mt-0.5 text-[11px]" : "mt-1 text-[15px]"} ${on ? "text-[var(--c)]" : "text-ink"}`}>
                {o.price}
              </span>
            )}
            {o.note && <span className="mt-1 block text-[11px] font-semibold leading-snug text-ink-3">{o.note}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* --------------------------------- Stickers -------------------------------- */

/** A sheet that isn't finished yet is not a mistake; one that overflows is. */
const ISSUE_TEXT = { under: "text-amber-700 dark:text-amber-400", over: "text-red-500" };

function StickerBuilder({
  product,
  waterproof,
  sheets,
  active,
  countRef,
  onActive,
  onChange,
  onFiles,
  previewOf,
  converting,
}: {
  product: SpecialProduct;
  waterproof: boolean;
  sheets: Sheet[];
  active: number;
  /** where the sheet's count is, for the window to scroll to */
  countRef: React.RefObject<HTMLDivElement | null>;
  onActive: (i: number) => void;
  onChange: (next: Sheet[]) => void;
  onFiles: (files: File[]) => void;
  previewOf: (id: string) => string;
  converting: boolean;
}) {
  const { t, lang } = useCatalog();
  const sheet = sheets[active];
  const spec = SHEET[sheet.size];
  const count = sumCopies(sheet.designs);
  const issue = sheet.designs.length > 0 ? sheetIssue(sheet.size, count) : null;
  const perSticker = product.pricePerSticker;
  /** What this sheet would hold at a size, which its price may depend on: an
   *  empty one is priced as if it were full. */
  const countAt = (size: PieceSize) => Math.min(count || Infinity, SHEET[size].capacity);

  const update = (patch: Partial<Sheet>) =>
    onChange(sheets.map((s, i) => (i === active ? { ...s, ...patch } : s)));

  const setSize = (size: PieceSize) => {
    const { capacity } = SHEET[size];
    const designs = sheet.designs.slice(0, capacity);
    // Too many for the smaller sheet: share its places out rather than leave
    // the customer to count them off.
    update({ size, designs: sumCopies(designs) > capacity ? fillSheet(designs, size) : designs });
  };
  const setCopies = (i: number, copies: number) =>
    update({ designs: sheet.designs.map((d, j) => (j === i ? { ...d, copies } : d)) });
  const removeDesign = (i: number) => update({ designs: sheet.designs.filter((_, j) => j !== i) });

  function addSheet(copyOf?: Sheet) {
    if (sheets.length >= MAX_SHEETS) return;
    onChange([
      ...sheets,
      copyOf
        ? { ...copyOf, id: uid(), designs: copyOf.designs.map((d) => ({ ...d })) }
        : { id: uid(), size: sheet.size, designs: [] },
    ]);
    onActive(sheets.length);
  }
  function removeSheet(i: number) {
    if (sheets.length === 1) {
      onChange([{ ...sheets[0], designs: [] }]);
      return;
    }
    onChange(sheets.filter((_, j) => j !== i));
    onActive(Math.max(0, active - (i <= active ? 1 : 0)));
  }

  return (
    <div>
      <HintBox>{t("special.hint.sticker")}</HintBox>

      {/* As many sheets as they like, each with its own size and pictures */}
      <p className="mt-5 flex items-baseline justify-between gap-3 text-xs font-bold text-ink-2">
        {t("special.sheets")}
        <span className="text-[11px] font-semibold text-ink-3">{t("special.sheetsHint").replace("{n}", String(MAX_SHEETS))}</span>
      </p>
      <div className="no-scrollbar -mx-5 mt-2 flex items-stretch gap-2.5 overflow-x-auto px-5 py-1 sm:-mx-6 sm:px-6">
        {sheets.map((s, i) => {
          const n = sumCopies(s.designs);
          const bad = s.designs.length > 0 ? sheetIssue(s.size, n) : null;
          const on = i === active;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => onActive(i)}
              aria-pressed={on}
              className={`tap flex shrink-0 items-center gap-2.5 rounded-2xl border-2 p-2 pe-3.5 text-start transition ${
                on ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_10%,var(--surface))]" : "border-line-2 bg-surface hover:border-[var(--c)]"
              }`}
            >
              <span className={`grid place-items-center ${s.size === "large" ? "w-9" : "w-7"}`}>
                <SheetThumb designs={s.designs.slice(0, 4).map((d) => previewOf(d.art))} />
              </span>
              <span>
                <span className={`block text-xs font-extrabold ${on ? "text-[var(--c)]" : "text-ink"}`}>
                  {t("special.sheet")} {i + 1}
                </span>
                <span className="mt-0.5 block text-[10px] font-semibold text-ink-3">{t(sizeKey("sticker", s.size))}</span>
                <span className={`block text-[10px] font-bold tabular-nums ${bad ? ISSUE_TEXT[bad] : "text-ink-3"}`}>
                  {n}/{SHEET[s.size].capacity}
                </span>
              </span>
            </button>
          );
        })}
        {sheets.length < MAX_SHEETS && (
          <button
            type="button"
            onClick={() => addSheet()}
            className="tap flex min-h-16 shrink-0 items-center gap-1.5 rounded-2xl border-2 border-dashed border-[color-mix(in_srgb,var(--c)_45%,transparent)] bg-[color-mix(in_srgb,var(--c)_5%,var(--surface))] px-4 text-xs font-bold text-[var(--c)] transition hover:border-[var(--c)]"
          >
            <Plus size={15} />
            {t("special.addSheet")}
          </button>
        )}
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] lg:items-start">
        {/* The sheet as it will be printed */}
        <div className="mx-auto w-full max-w-[15.5rem] sm:max-w-[17rem]">
          <div className="relative">
            {/* The other sheets of the order, under this one */}
            {sheets.length > 2 && <span aria-hidden="true" className="absolute inset-0 translate-x-2 translate-y-2 rotate-2 rounded-[3%] border border-zinc-200 bg-zinc-100" />}
            {sheets.length > 1 && <span aria-hidden="true" className="absolute inset-0 translate-x-1 translate-y-1 rotate-1 rounded-[3%] border border-zinc-200 bg-zinc-50" />}
            <SheetPreview
              key={sheet.id}
              size={sheet.size}
              designs={sheet.designs.map((d) => ({ src: previewOf(d.art), copies: d.copies }))}
            />
          </div>
          <p className="mt-3 text-center text-[11px] font-bold text-ink-2">{t("special.previewSheet")}</p>
          <p className="text-center text-[10px] leading-relaxed text-ink-3">{t("special.previewNote")}</p>
        </div>

        <div className="space-y-4">
          {/* Size, with what this sheet costs at each */}
          <div>
            <p className="mb-2 text-xs font-bold text-ink-2">{t("special.size")}</p>
            <SizeToggle<PieceSize>
              value={sheet.size}
              onChange={setSize}
              options={(["large", "small"] as const).map((s) => ({
                id: s,
                label: t(SHEET[s].labelKey),
                price: formatPrice(sheetPrice(product, s, waterproof, countAt(s)), lang),
                note: t("special.holds").replace("{n}", String(SHEET[s].capacity)).replace("{m}", String(SHEET[s].min)),
              }))}
            />
            <p className="mt-2 text-[11px] font-semibold tabular-nums text-ink-3">
              {perSticker > 0
                ? t("special.stickerPriceNote")
                    .replace("{base}", formatPrice(sheetPrice(product, sheet.size, waterproof, 0), lang))
                    .replace("{n}", String(countAt(sheet.size)))
                    .replace("{each}", formatPrice(perSticker, lang))
                : t("special.sheetPriceNote")}
            </p>
          </div>

          {/* How full this sheet is */}
          <div ref={countRef}>
            <div className="mb-1.5 flex min-h-9 items-center justify-between gap-3 text-xs font-bold">
              <span className="tabular-nums text-ink">
                {t("special.count").replace("{n}", String(count)).replace("{cap}", String(spec.capacity))}
              </span>
              {sheet.designs.length > 0 && count !== spec.capacity && (
                <button
                  type="button"
                  onClick={() => update({ designs: fillSheet(sheet.designs, sheet.size) })}
                  className="tap rounded-xl border border-[color-mix(in_srgb,var(--c)_45%,transparent)] bg-[color-mix(in_srgb,var(--c)_8%,var(--surface))] px-3.5 py-2 text-[11px] font-extrabold text-[var(--c)] transition hover:border-[var(--c)]"
                >
                  {t("special.fill")}
                </button>
              )}
            </div>
            <div aria-hidden="true" className="relative h-2 overflow-hidden rounded-full bg-surface-3">
              <span
                className={`absolute inset-0 origin-[left] rounded-full transition-transform duration-300 rtl:origin-[right] ${issue === "over" ? "bg-red-500" : "bg-[var(--c)]"}`}
                style={{ transform: `scaleX(${Math.min(1, count / spec.capacity)})` }}
              />
              {/* The minimum, marked on the track */}
              <span className="absolute inset-y-0 w-0.5 bg-ink/40" style={{ insetInlineStart: `${(spec.min / spec.capacity) * 100}%` }} />
            </div>
            {issue && (
              <p className={`mt-1.5 text-[11px] font-bold ${ISSUE_TEXT[issue]}`}>
                {issue === "under"
                  ? t("special.under").replace("{n}", String(spec.min - count))
                  : t("special.over").replace("{cap}", String(spec.capacity)).replace("{n}", String(count - spec.capacity))}
              </p>
            )}
          </div>

          {/* The designs on this sheet and how many of each */}
          <div className="grid grid-cols-2 gap-2.5 min-[360px]:grid-cols-3 sm:grid-cols-4">
            {sheet.designs.map((d, i) => (
              <div key={d.art} className="rounded-2xl border border-line-2 bg-surface-2/40 p-2">
                <span className="relative block aspect-square overflow-hidden rounded-xl border-2 border-white bg-white shadow-sm">
                  {/* eslint-disable-next-line @next/next/no-img-element -- an in-browser blob, nothing to optimise */}
                  <img src={previewOf(d.art)} alt="" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removeDesign(i)}
                    aria-label={t("cart.remove")}
                    className="tap absolute end-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-white transition hover:bg-red-500"
                  >
                    <X size={12} />
                  </button>
                </span>
                <div className="mt-2">
                  <QtyStepper fluid size="sm" value={d.copies} min={1} max={MAX_COPIES} onChange={(n) => setCopies(i, n)} />
                </div>
              </div>
            ))}
            {sheet.designs.length < spec.capacity && (
              <AddTile
                onFiles={onFiles}
                converting={converting}
                className="min-h-28 rounded-2xl"
              />
            )}
          </div>

          {(sheets.length > 1 || sheet.designs.length > 0) && (
            <div className="flex flex-wrap gap-2">
              {sheet.designs.length > 0 && sheets.length < MAX_SHEETS && (
                <button
                  type="button"
                  onClick={() => addSheet(sheet)}
                  className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[11px] font-bold text-ink-2 transition hover:border-[var(--c)] hover:text-[var(--c)]"
                >
                  <Copy size={13} />
                  {t("special.duplicate")}
                </button>
              )}
              <button
                type="button"
                onClick={() => removeSheet(active)}
                className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-[11px] font-bold text-ink-2 transition hover:border-red-500/60 hover:text-red-500"
              >
                <Trash size={13} />
                {t("special.removeSheet")}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------- Brooches, medals, posters ------------------------ */

function PieceBuilder({
  product,
  pieces,
  size,
  onChange,
  onFiles,
  onSizeAll,
  previewOf,
  converting,
  legacyShort,
}: {
  product: SpecialProduct;
  pieces: Piece[];
  size: PieceSize;
  onChange: (next: Piece[]) => void;
  onFiles: (files: File[]) => void;
  onSizeAll: (s: PieceSize) => void;
  previewOf: (id: string) => string;
  converting: boolean;
  legacyShort: number;
}) {
  const { t, lang } = useCatalog();
  const kind = product.kind;
  const legacy = !!product.legacy;
  const sized = hasSizes(kind) && !legacy;
  const sizes = (["large", "small"] as const).map((s) => ({
    id: s,
    label: t(sizeKey(kind, s)),
    price: formatPrice(piecePrice(product, false, s), lang),
  }));
  const set = (i: number, patch: Partial<Piece>) =>
    onChange(pieces.map((p, j) => (j === i ? { ...p, ...patch } : p)));

  // A plain function, not a nested component: a component defined here would be
  // a new type on every render and remount every preview as the customer types.
  const mock = (p: Piece) =>
    kind === "brooch" ? (
      <BroochPiece src={previewOf(p.art)} size={p.size} />
    ) : kind === "medal" ? (
      <MedalPiece src={previewOf(p.art)} />
    ) : kind === "poster" ? (
      <PosterPiece src={previewOf(p.art)} />
    ) : (
      <span className="relative block aspect-square overflow-hidden rounded-[18%] border-2 border-white bg-white shadow-md">
        {/* eslint-disable-next-line @next/next/no-img-element -- an in-browser blob */}
        <img src={previewOf(p.art)} alt="" className="h-full w-full object-cover" />
      </span>
    );

  const hint = legacy
    ? kind === "sticker"
      ? t("custom.oneStickerPerImage")
      : kind === "brooch"
        ? t("custom.oneBroochPerImage")
        : t("special.hint.poster")
    : t(`special.hint.${kind}` as "special.hint.brooch");

  return (
    <div>
      <HintBox>{hint}</HintBox>

      {sized && (
        <div className="mt-4">
          <p className="mb-2 text-xs font-bold text-ink-2">{t(pieces.length > 1 ? "special.sizeAll" : "special.size")}</p>
          <SizeToggle<PieceSize>
            value={size}
            onChange={onSizeAll}
            options={sizes.map((s) => ({ ...s, note: t("special.perPiece") }))}
          />
        </div>
      )}
      <div className="mt-4 flex items-baseline justify-between gap-3 text-xs font-bold text-ink-2">
        {sized ? (
          <p>{t("special.yourPieces")}</p>
        ) : (
          <p>
            {t(KIND_KEY[kind])} · {formatPrice(piecePrice(product, false), lang)}{" "}
            <span className="font-semibold text-ink-3">{t(kind === "poster" ? "special.perImage" : "special.perPiece")}</span>
          </p>
        )}
        {pieces.length > 0 && (
          <p className="text-[11px] font-semibold tabular-nums text-ink-3">
            {legacy ? pieces.length : sumCopies(pieces)} {t("special.unit.pieces")}
          </p>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {pieces.map((p, i) => (
          <div key={p.art} className="relative flex flex-col rounded-2xl border border-line-2 bg-surface-2/40 p-3">
            <button
              type="button"
              onClick={() => onChange(pieces.filter((_, j) => j !== i))}
              aria-label={t("cart.remove")}
              className="tap absolute end-2 top-2 z-10 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white transition hover:bg-red-500"
            >
              <X size={13} />
            </button>
            <div className={`mx-auto w-full ${kind === "poster" ? "max-w-[7.5rem]" : "max-w-[7rem]"}`}>
              {mock(p)}
            </div>
            {!legacy && (
              // At the foot of the card, so a row of different sizes lines up.
              <div className="mt-auto space-y-2 pt-3">
                {sized && <SizeToggle<PieceSize> small value={p.size} onChange={(s) => set(i, { size: s })} options={sizes} />}
                <div className="grid place-items-center">
                  <QtyStepper size="sm" value={p.copies} min={1} max={MAX_COPIES} onChange={(n) => set(i, { copies: n })} />
                </div>
              </div>
            )}
          </div>
        ))}
        <AddTile
          onFiles={onFiles}
          converting={converting}
          className={`rounded-2xl ${kind === "poster" ? "aspect-[3/4]" : "min-h-36"}`}
        />
      </div>

      {legacyShort > 0 && pieces.length > 0 && (
        <p className="mt-2 text-[11px] font-bold text-red-500">
          {t("special.minLegacy").replace("{n}", String(LEGACY_MIN_STICKERS))}
        </p>
      )}
      {pieces.length > 0 && !legacy && (
        <p className="mt-2 text-[10px] leading-relaxed text-ink-3">{t("special.previewNote")}</p>
      )}
    </div>
  );
}
