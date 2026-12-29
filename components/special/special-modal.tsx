"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCatalog, useStoreActions } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { ProductSound } from "@/components/layout/product-sound";
import { PickButton } from "@/components/special/builder-parts";
import { DiscBuilder, isStarted, missingPart, newMedal, type Medal } from "@/components/special/disc-builder";
import { KindMark } from "@/components/special/kind-mark";
import { PieceBuilder, type Piece } from "@/components/special/piece-builder";
import { DiscMedal, SheetPreview, SpecialPiece } from "@/components/special/pieces";
import { PreviewStage } from "@/components/special/preview-stage";
import { newSheet, placeOnSheets, SheetBuilder, type Sheet } from "@/components/special/sheet-builder";
import { SheetSave } from "@/components/special/sheet-save";
import { useArtworks } from "@/components/special/use-artworks";
import { Cart, Droplet, Plus, Tag, X } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR, MANUAL_ORDER_COLOR } from "@/lib/products";
import {
  DISC_PARTS,
  hasTwoSizes,
  MAX_DESIGNS,
  piecePrice,
  SHEET,
  sheetIssue,
  sheetPrice,
  sheetSizes,
  sumCopies,
  type DiscPart,
  type PieceSize,
  type SpecialProduct,
} from "@/lib/special";
import { MAX_DIMENSION } from "@/lib/webp";
import { uploadImagePair } from "@/lib/upload-image";
import { prefersReducedMotion } from "@/lib/theme-swap";

type CSSVars = React.CSSProperties & Record<string, string>;

/** Uploads at once. Three keeps a phone on bad data moving without choking it. */
const UPLOAD_POOL = 3;

/** On the grey the large preview stands on. */
const STAGE_BUTTON =
  "tap inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[13px] font-bold text-zinc-800 shadow-[0_6px_18px_-8px_rgb(0_0_0/0.6)] transition hover:bg-zinc-100 disabled:opacity-75";

const FOOTER_BUTTON =
  "tap cta relative flex flex-1 items-center justify-center gap-2 overflow-hidden rounded-2xl bg-[var(--c)] py-3.5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50";

/** What is being made: sheets of stickers, disc medals, or pieces of anything
 *  else. Only the one the product is has anything in it. */
interface Work {
  sheets: Sheet[];
  medals: Medal[];
  pieces: Piece[];
}

/** The pictures it uses, in order. */
const artOf = ({ sheets, medals, pieces }: Work) =>
  new Set([
    ...[...sheets.flatMap((s) => s.designs), ...pieces].map((d) => d.art),
    ...medals.flatMap((m) => DISC_PARTS.map((part) => m[part]).filter((id) => id !== "")),
  ]);

/**
 * The order window for one special product, in the order a customer thinks: the
 * size, their pictures, how many of each. What it will look like is drawn as
 * they go, small enough never to be in the way; the rest (waterproof, a note,
 * what the admin wrote about it) comes after.
 *
 * On a phone it is a sheet rising from the bottom with its button always in
 * reach; from `lg` up it is a wide dialog.
 */
export function SpecialModal({ product, onClose }: { product: SpecialProduct; onClose: () => void }) {
  const { t, lang } = useCatalog();
  const { addSpecialOrder, openCart } = useStoreActions();
  const { isAdmin, ready } = useAuth();
  const art = useArtworks();

  const sticker = product.kind === "sticker";
  const disc = product.kind === "disc";
  const twoSizes = hasTwoSizes(product);
  const name = lang === "ar" ? product.nameAr : product.nameEn || product.nameAr;
  const about = lang === "ar" ? product.descriptionAr : product.descriptionEn || product.descriptionAr;
  const canWaterproof = product.waterproofExtra !== null;

  const [sheets, setSheets] = useState<Sheet[]>(() => [newSheet(sheetSizes(product)[0])]);
  const [activeSheet, setActive] = useState(0);
  const active = Math.min(activeSheet, sheets.length - 1);
  const [pieces, setPieces] = useState<Piece[]>([]);
  // The first one is there from the start: its empty places say what it takes.
  const [medals, setMedals] = useState<Medal[]>(() => (disc ? [newMedal("large")] : []));
  /** "medal:part" while the picture for it is being made ready */
  const [filling, setFilling] = useState<string | null>(null);
  const [pieceSize, setPieceSize] = useState<PieceSize>("large");
  const [waterproof, setWaterproof] = useState(false);
  const [note, setNote] = useState("");
  /** the preview on screen, large: which piece, or the sheet being filled */
  const [zoom, setZoom] = useState<number | null>(null);
  const [progress, setProgress] = useState<{ done: number; of: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [closeArmed, setCloseArmed] = useState(false);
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
    // The large preview closes itself first.
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && zoom === null && requestClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [requestClose, zoom]);

  /* -------------------------------- editing -------------------------------- */

  /** Each new picture takes one place; more copies are the customer's to add. */
  async function addFiles(files: File[]) {
    const ids = await art.add(files, MAX_DESIGNS - art.arts.length);
    const added = ids.map((id) => ({ art: id, copies: 1 }));
    if (added.length === 0) return;
    if (sticker) setSheets((prev) => placeOnSheets(prev, Math.min(active, prev.length - 1), added));
    else setPieces((prev) => [...prev, ...added.map((d) => ({ ...d, size: pieceSize }))]);
  }

  /** One picture, for one place of a medal. The one that was there is let go. */
  async function fillPart(id: string, part: DiscPart, files: File[]) {
    const before = medals.find((m) => m.id === id)?.[part];
    setFilling(`${id}:${part}`);
    const [added] = await art.add(files, 1).finally(() => setFilling(null));
    if (!added) return;
    setMedals((prev) => prev.map((m) => (m.id === id ? { ...m, [part]: added } : m)));
    if (before) art.remove([before]);
  }

  /** Take a change, and let go of the pictures it leaves nowhere. */
  function apply(change: Partial<Work>) {
    const now = { sheets, medals, pieces };
    const next = { ...now, ...change };
    const used = artOf(next);
    art.remove([...artOf(now)].filter((id) => !used.has(id)));
    setSheets(next.sheets);
    setMedals(next.medals);
    setPieces(next.pieces);
  }

  function sizeAll(size: PieceSize) {
    setPieceSize(size);
    setPieces((prev) => prev.map((p) => ({ ...p, size })));
    setMedals((prev) => prev.map((m) => ({ ...m, size })));
  }

  /** Bring up the sheet that needs more, at the place where more is added. */
  function showShort(s: Sheet) {
    setActive(sheets.indexOf(s));
    countRef.current?.scrollIntoView({ block: "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  /* --------------------------------- prices --------------------------------- */

  /** The medals that are part of the order: one nobody has put a picture in is only an offer. */
  const started = medals.filter(isStarted);
  const autoTotal = sticker
    ? sheets.reduce(
        (s, sh) => s + (sh.designs.length ? sheetPrice(product, sh.size, waterproof, sumCopies(sh.designs)) : 0),
        0,
      )
    : (disc ? started : pieces).reduce((s, p) => s + piecePrice(product, waterproof, p.size) * p.copies, 0);
  // Offered only once auth has resolved, so it can't flash up for a customer.
  // An empty box is an admin who hasn't typed yet, not a price of zero.
  const canPriceManually = ready && isAdmin;
  const manual = canPriceManually && manualOn && /^\d+$/.test(manualPrice) ? Number(manualPrice) : null;
  const total = manual ?? autoTotal;

  const readySheets = sheets.filter((s) => s.designs.length > 0);
  /** The sheet being looked at, as a picture of it. */
  const onSheet = sticker
    ? sheets[active].designs.map((d) => ({ src: art.previewOf(d.art), copies: d.copies }))
    : [];
  /** Nothing to sell yet: the button at the foot asks for pictures first. */
  const empty = sticker ? readySheets.length === 0 : (disc ? started : pieces).length === 0;
  /** The first sheet that can't be printed yet, for having too few on it. */
  const short = readySheets.find((s) => sheetIssue(s.size, sumCopies(s.designs)) === "under");
  /** The medal that isn't finished, and the next picture it can't do without. */
  const unfinished = started.length > 0 ? started.find((m) => missingPart(m)) : medals[0];
  const missing = unfinished ? missingPart(unfinished) : null;
  const canSend =
    !art.converting &&
    !busy &&
    !empty &&
    !missing &&
    readySheets.every((s) => sheetIssue(s.size, sumCopies(s.designs)) === null) &&
    (!manualOn || manual !== null);

  /* --------------------------------- submit --------------------------------- */

  async function submit() {
    if (!canSend) return;
    setError(null);
    const usedIds = [...artOf({ sheets: readySheets, medals: started, pieces })];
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
          : disc
            ? {
                designs: started.map((m) => ({
                  url: url(m.face),
                  back: url(m.back),
                  ...(m.disc ? { disc: url(m.disc) } : {}),
                  copies: m.copies,
                  ...(twoSizes ? { size: m.size } : {}),
                })),
              }
            : {
                designs: pieces.map((p) => ({
                  url: url(p.art),
                  copies: p.copies,
                  ...(twoSizes ? { size: p.size } : {}),
                })),
              }),
      });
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
        aria-label={name}
        style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
        className={`relative z-10 flex max-h-[93dvh] w-full animate-pop flex-col overflow-hidden rounded-t-3xl border border-line-2 bg-surface shadow-2xl sm:max-h-[90vh] sm:max-w-xl sm:rounded-3xl ${
          sticker ? "lg:max-w-3xl" : "lg:max-w-2xl"
        }`}
      >
        <header className="flex shrink-0 items-center gap-3 border-b border-line-2 px-4 py-3 sm:px-6">
          <KindMark kind={product.kind} />
          <h2 className="line-clamp-2 min-w-0 flex-1 text-base font-black leading-snug text-ink">{name}</h2>
          {product.musicUrl && (
            <ProductSound url={product.musicUrl} title={product.musicTitle} volume={product.musicVolume} compact />
          )}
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

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5">
          {sticker ? (
            <SheetBuilder
              product={product}
              waterproof={waterproof}
              sheets={sheets}
              active={active}
              countRef={countRef}
              onActive={setActive}
              onChange={(next) => apply({ sheets: next })}
              onFiles={addFiles}
              onZoom={() => setZoom(0)}
              previewOf={art.previewOf}
              converting={art.converting}
            />
          ) : disc ? (
            <DiscBuilder
              product={product}
              medals={medals}
              size={pieceSize}
              onChange={(next) => apply({ medals: next })}
              onPicture={fillPart}
              onSizeAll={sizeAll}
              onZoom={setZoom}
              previewOf={art.previewOf}
              filling={filling}
            />
          ) : (
            <PieceBuilder
              product={product}
              pieces={pieces}
              size={pieceSize}
              onChange={(next) => apply({ pieces: next })}
              onFiles={addFiles}
              onSizeAll={sizeAll}
              onZoom={setZoom}
              previewOf={art.previewOf}
              converting={art.converting}
            />
          )}

          {art.tooBig && <p className="mt-3 text-[11px] font-bold text-amber-600">{t("custom.tooBig")}</p>}
          {art.arts.length >= MAX_DESIGNS && (
            <p className="mt-3 text-[11px] font-bold text-amber-600">
              {t("special.maxDesigns").replace("{n}", String(MAX_DESIGNS))}
            </p>
          )}

          <div className="mt-5 space-y-3">
            {canWaterproof && (
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line-2 bg-surface-2/50 px-4 py-3">
                <span className="flex flex-wrap items-center gap-x-2 text-[13px] font-semibold text-ink">
                  <Droplet size={16} style={{ color: CUSTOM_ORDER_COLOR }} />
                  {t("product.waterproofOption")}
                  {(product.waterproofExtra ?? 0) > 0 && (
                    <span className="text-[11px] font-bold text-ink-3">
                      (+{formatPrice(product.waterproofExtra ?? 0, lang)} {t(sticker ? "special.perSheet" : "special.perPiece")})
                    </span>
                  )}
                </span>
                <input
                  type="checkbox"
                  checked={waterproof}
                  onChange={(e) => setWaterproof(e.target.checked)}
                  style={{ "--check-accent": CUSTOM_ORDER_COLOR } as CSSVars}
                  className="h-5 w-5 shrink-0"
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

            {about && (
              <div className="border-t border-line-2 pt-3">
                <p className="text-xs font-bold text-ink-2">{t("special.about")}</p>
                <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-ink-3">{about}</p>
              </div>
            )}
          </div>
        </div>

        {/* Always in reach: the total and the one thing to press. */}
        <footer className="shrink-0 border-t border-line-2 bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5 sm:px-6">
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
            {missing && unfinished && !art.converting ? (
              // The next picture, by its place: the front, then the back.
              <PickButton single onFiles={(files) => fillPart(unfinished.id, missing, files)} className={FOOTER_BUTTON}>
                <Plus size={17} />
                {t(`special.disc.add.${missing}`)}
              </PickButton>
            ) : empty && !art.converting ? (
              <PickButton onFiles={addFiles} className={FOOTER_BUTTON}>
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

      {zoom !== null &&
        (sticker ? (
          <PreviewStage
            width="min(88vw, 26rem, calc((100dvh - 14rem) * 0.71))"
            onClose={() => setZoom(null)}
            action={
              onSheet.length > 0 && (
                <SheetSave
                  sheet={{ size: sheets[active].size, designs: onSheet }}
                  name={`rofoof-sheet-${active + 1}`}
                  className={STAGE_BUTTON}
                />
              )
            }
          >
            <SheetPreview size={sheets[active].size} designs={onSheet} />
          </PreviewStage>
        ) : disc ? (
          medals[zoom] && (
            <PreviewStage width="min(86vw, 25rem, 56dvh)" onClose={() => setZoom(null)}>
              <DiscMedal
                pictures={{
                  face: art.previewOf(medals[zoom].face),
                  back: art.previewOf(medals[zoom].back),
                  disc: art.previewOf(medals[zoom].disc),
                }}
                sizes="190px"
              />
            </PreviewStage>
          )
        ) : (
          pieces[zoom] && (
            <PreviewStage width="min(72vw, 21rem, 52dvh)" onClose={() => setZoom(null)}>
              <SpecialPiece
                kind={product.kind}
                src={art.previewOf(pieces[zoom].art)}
                size={twoSizes ? pieces[zoom].size : "large"}
                sizes="336px"
              />
            </PreviewStage>
          )
        ))}
    </div>,
    document.body,
  );
}
