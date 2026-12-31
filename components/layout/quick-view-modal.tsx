"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { MAX_LINE_QTY, useStore } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import {
  X,
  Heart,
  Cart,
  Check,
  Truck,
  Droplet,
  Plus,
  Tag,
  Gift,
} from "@/components/icons";
import { ProductPhotos } from "@/components/layout/product-photos";
import { ProductSound } from "@/components/layout/product-sound";
import { NO_PICKS, SizeCounts, SizeForAll, SIZES, type Picks } from "@/components/layout/size-picks";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { PriceLadder } from "@/components/ui/price-ladder";
import { Lightbox } from "@/components/ui/lightbox";
import { RetryImage } from "@/components/ui/retry-image";
import { Countdown } from "@/components/ui/countdown";
import { formatPrice } from "@/lib/format";
import {
  isSoldOut,
  itemInStock,
  stockCeilingFor,
  type PriceTier,
  type Product,
  type ProductItem,
} from "@/lib/products";
import {
  bundleOfferFor,
  discountView,
  linePricing,
  listUnit,
  liveFlashOffer,
  volumeUnitPrice,
} from "@/lib/pricing";
import { toWebpVariants, MAX_UPLOAD_BYTES, MAX_DIMENSION } from "@/lib/webp";
import { uploadImagePair } from "@/lib/upload-image";
import type { DictKey } from "@/lib/i18n";
import type { PieceSize } from "@/lib/special";

type CSSVars = React.CSSProperties & Record<string, string>;

/** What a product that isn't a package is picked under: it is its only thing. */
const ITSELF = "";
const countOf = (p: Picks) => p.large + p.small;

/** Room for the picture beside the details rather than above them: Tailwind's `md`. */
const WIDE = "(min-width: 48rem)";
const watchWide = (tell: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", tell);
  return () => query.removeEventListener("change", tell);
};

export function QuickViewModal() {
  const { quickView, closeQuickView } = useStore();

  useEffect(() => {
    if (!quickView) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeQuickView();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [quickView, closeQuickView]);

  if (!quickView) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div
        onClick={closeQuickView}
        className="backdrop-in absolute inset-0 bg-black/55 backdrop-blur-[3px]"
      />
      <Content key={quickView.id} product={quickView} onClose={closeQuickView} />
    </div>
  );
}

function Content({ product, onClose }: { product: Product; onClose: () => void }) {
  const {
    lang,
    t,
    addToCart,
    openCart,
    isWished,
    toggleWish,
    offers,
    volumeTiers,
    now,
    cart,
    getProduct,
    siteSettings,
  } = useStore();
  // Stock counts are shown to the shop, not to the shopper — see the picker grid.
  const { isAdmin, ready } = useAuth();
  const customFileRef = useRef<HTMLInputElement>(null);

  const isPackage = product.kind === "package" && product.items.length > 0;
  const isTiered = product.kind === "tiered" && product.tiers.length > 0;

  /** sold large and small: each is counted by itself */
  const twoSizes = product.twoSizes === true;
  // Open on the first design that can actually be bought, not simply the first
  // one: preselecting something sold out would put the modal in a state the
  // shopper can't check out from and can't see the cause of.
  const firstAvailable = isPackage
    ? (product.items.find(itemInStock) ?? product.items[0])
    : undefined;
  // How many of what: by design in a package, so several can be picked from the
  // one window, or of the product ITSELF.
  const [selections, setSelections] = useState<Record<string, Picks>>(() =>
    !isPackage
      ? { [ITSELF]: { large: 1, small: 0 } }
      : firstAvailable && itemInStock(firstAvailable)
        ? { [firstAvailable.id]: { large: 1, small: 0 } }
        : {},
  );
  /** the size a design is picked in */
  const [newSize, setNewSize] = useState<PieceSize>("large");
  const [previewId, setPreviewId] = useState<string | null>(firstAvailable?.id ?? null);
  const [note, setNote] = useState("");
  const [added, setAdded] = useState(false);
  const [waterproof, setWaterproof] = useState(false);
  const [customUrl, setCustomUrl] = useState<string | null>(null);
  const [uploadingCustom, setUploadingCustom] = useState(false);
  const [customError, setCustomError] = useState<DictKey | null>(null);
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  // Which of the two places the pictures go in. Only that one is drawn: a hidden
  // copy would still download them.
  const wide = useSyncExternalStore(watchWide, () => window.matchMedia(WIDE).matches, () => false);

  const name = lang === "ar" ? product.nameAr : product.nameEn;
  const sub = lang === "ar" ? product.subAr : product.subEn;
  const desc = lang === "ar" ? product.descAr : product.descEn;
  const wished = isWished(product.id);
  const style: CSSVars = { "--c": product.color };

  // One clock for the whole modal (the store's, ticking every minute), so the
  // offer note, the headline percentage and the price below can never disagree
  // about whether a flash sale is still running.
  const flash = liveFlashOffer(product, offers, now);
  const bundle = bundleOfferFor(product, offers);
  /** headline discount — the same number the product's card advertises */
  const sale = discountView(product, offers, now);

  const picksOf = (id: string) => selections[id] ?? NO_PICKS;
  // Price/quantity summed across everything chosen.
  // Volume-priced products share ONE by-count ladder: the unit price falls as
  // more designs are picked, so resolve the count first, then the tier price.
  const things: (ProductItem | null)[] = isPackage ? product.items : [null];
  const selectedCount = things.reduce((s, it) => s + countOf(picksOf(it?.id ?? ITSELF)), 0);
  /**
   * Pieces already in the cart that count toward the shared by-count ladder.
   *
   * The ladder is pooled across the WHOLE cart — that is the point of it, and
   * `place_order` resolves the tier from the finished order, not from one line.
   * Quoting this selection on its own therefore quoted a price the shopper would
   * never be charged: always too dear, and only corrected once they had reached
   * the cart, which reads exactly like the shop changing the price on them. The
   * modal now prices what they will actually pay.
   *
   * Adding is safe rather than double-counting: `addToCart` merges into an
   * existing line, so `selectedCount` is always the pieces being ADDED to this
   * total, never pieces that are already inside it.
   */
  const cartVolumeCount = useMemo(
    () =>
      product.volumePriced
        ? cart.reduce((n, l) => (getProduct(l.id)?.volumePriced ? n + l.qty : n), 0)
        : 0,
    [product.volumePriced, cart, getProduct],
  );
  /** What the ladder is answering for: this selection plus the cart's pieces. */
  const ladderCount = selectedCount + cartVolumeCount;
  const volumeUnit = product.volumePriced
    ? volumeUnitPrice(ladderCount, volumeTiers) ?? undefined
    : undefined;

  /**
   * Whether this product can be sold waterproof AT ALL right now: its own flag
   * AND the shop-wide master switch (dashboard → Inventory).
   *
   * `waterproofOn` is what every price below reads, never the raw checkbox —
   * so an admin switching the add-on off mid-session withdraws the surcharge
   * along with the control, instead of leaving a checked box quietly charging
   * for something the shop has stopped offering.
   */
  const waterproofOffered = Boolean(product.waterproof) && siteSettings.waterproofProductsActive;
  const waterproofOn = waterproof && waterproofOffered;

  /** What goes in the cart: one line per design and size. */
  const lines = things.flatMap((item) =>
    SIZES.filter((size) => picksOf(item?.id ?? ITSELF)[size] > 0).map((size) => {
      const q = picksOf(item?.id ?? ITSELF)[size];
      const p = linePricing(product, q, { item, waterproof: waterproofOn, size, volumeUnit }, offers, now);
      const baseUnit =
        // A package's designs show the ladder's price as theirs; a product by
        // itself shows its own, with the ladder's as the better one.
        ((isPackage ? volumeUnit : undefined) ?? listUnit(product, q, { item, size })) +
        (waterproofOn ? product.waterproofSurcharge : 0);
      return { item, size, qty: q, ...p, baseTotal: baseUnit * Math.max(q - p.free, 0) };
    }),
  );
  const sum = (of: "total" | "baseTotal" | "free") => lines.reduce((s, l) => s + l[of], 0);
  const displayTotal = sum("total");
  const displayBase = sum("baseTotal");
  const displayFree = sum("free");
  const showStruck = displayBase > displayTotal;
  // What this exact selection saves — waterproof and every other add-on are
  // already inside both figures, so the percentage is off what's really paid.
  const savedAmount = Math.max(displayBase - displayTotal, 0);
  const savedPercent = displayBase > 0 ? Math.round((savedAmount / displayBase) * 100) : 0;
  // From the count, never the sold_out flag: the database sets that flag when
  // stock reaches zero and nothing in this app can clear it, so a restocked
  // product stayed unbuyable with its new count showing on it. See isSoldOut().
  const soldOut = isSoldOut(product);
  const canAdd = !soldOut && selectedCount > 0;

  /**
   * The one ladder that actually sets this product's unit price.
   *
   * `unitPriceFor` prefers the global by-count ladder over a product's own tiers
   * (a supplied `volumeUnit` short-circuits the tier lookup), and the product
   * editor flags every `tiered` product as by-count — so a tiered product was
   * drawing TWO boxes, both headed "Volume pricing", the second of which had no
   * effect on any price and nothing on screen saying so. That is the "meaningless
   * box" half of the complaint; the other half was products showing neither,
   * which is correct — they are not sold by count.
   *
   * Whichever ladder is drawn, it is the one the shopper is actually being priced
   * against, and `pooled` is what decides which sentence explains it.
   */
  const ladder: { rungs: readonly PriceTier[]; count: number; pooled: boolean } | null =
    product.volumePriced && volumeTiers.length > 0
      ? { rungs: volumeTiers, count: ladderCount, pooled: true }
      : isTiered
        ? { rungs: product.tiers, count: Math.max(...SIZES.map((s) => picksOf(ITSELF)[s])), pooled: false }
        : null;

  // The pictures to look through: a package's designs, or the product's own. In a
  // package, looking at a design doesn't pick it; the grid does.
  const designs = isPackage ? product.items.filter((it) => it.imageUrl) : [];
  const photos = isPackage ? designs.map((it) => it.imageUrl) : product.images;
  const photoIndex = Math.min(
    Math.max(0, isPackage ? designs.findIndex((it) => it.id === previewId) : galleryIndex),
    Math.max(0, photos.length - 1),
  );
  const showPhoto = (i: number) => (isPackage ? setPreviewId(designs[i].id) : setGalleryIndex(i));
  const pictures = (sizes: string) => (
    <ProductPhotos
      product={product}
      name={name}
      images={photos}
      index={photoIndex}
      onIndex={showPhoto}
      onOpen={() => setZoomed(true)}
      sizes={sizes}
    />
  );

  /** The most there can be of one thing, both sizes together: none of a design
   *  that has run out. */
  const ceilingOf = (id: string) => {
    const item = product.items.find((it) => it.id === id);
    if (item && !itemInStock(item)) return 0;
    return stockCeilingFor(product, id || undefined) ?? MAX_LINE_QTY;
  };

  function setPicks(id: string, next: Picks) {
    // Every way of counting stops at the stock by itself; the cap is here too,
    // because nothing should put more in the selection than the shop has.
    const large = Math.min(ceilingOf(id), next.large);
    const small = Math.min(ceilingOf(id) - large, next.small);
    setSelections((prev) => {
      const copy = { ...prev };
      if (large + small <= 0 && id !== ITSELF) delete copy[id];
      else copy[id] = { large, small };
      return copy;
    });
    if (id !== ITSELF && large + small > 0) setPreviewId(id);
  }

  /** Everything picked becomes this size, and so does whatever is picked next. */
  function sizeAll(size: PieceSize) {
    setNewSize(size);
    setSelections((prev) =>
      Object.fromEntries(Object.entries(prev).map(([id, p]) => [id, { ...NO_PICKS, [size]: countOf(p) }])),
    );
  }

  const picked = product.items.filter((it) => countOf(picksOf(it.id)) > 0);
  /** The one size everything is, or null when some are large and some small. */
  const oneSize =
    SIZES.find((s) => picked.every((it) => picksOf(it.id)[s] === countOf(picksOf(it.id))) && (picked.length > 0 || s === newSize)) ?? null;
  /** What one costs in a size, before any discount. Priced by count, every design
   *  costs what the ladder says, and less as more are picked. */
  const unitIn = (item: ProductItem | null, size: PieceSize) => volumeUnit ?? listUnit(product, 1, { item, size });
  /** The same of the whole product: "from" where designs differ. */
  const priceIn = (size: PieceSize) => {
    const each = things.map((item) => unitIn(item, size));
    const from = Math.min(...each);
    return `${from < Math.max(...each) ? `${t("product.from")} ` : ""}${formatPrice(from, lang)}`;
  };
  const sizePrices = { large: priceIn("large"), small: priceIn("small") };

  async function pickCustom(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setCustomError(null);
    if (f.size > MAX_UPLOAD_BYTES) {
      setCustomError("custom.tooBig");
      return;
    }
    setUploadingCustom(true);
    // Re-encode to WebP in the browser so the bucket only stores compact files,
    // and write a thumb beside it — this artwork is echoed back at 48px here,
    // 64px in the cart and 40px in the orders board, none of which should be
    // pulling a print-resolution file.
    const image = await toWebpVariants(f);
    const uploaded = await uploadImagePair({
      bucket: "custom-artwork",
      base: crypto.randomUUID(),
      image,
      maxDimension: MAX_DIMENSION,
    });
    setUploadingCustom(false);
    if (uploaded.ok) {
      setCustomUrl(uploaded.url);
      return;
    }
    // A failure used to do NOTHING here — the spinner stopped, the panel looked
    // untouched, and the shopper was left tapping a button that silently
    // refused. Say so, and keep the machine code for the console.
    console.error("[quickView] artwork upload failed:", uploaded.error);
    setCustomError("custom.uploadFailed");
  }

  function handleAdd() {
    if (!canAdd) return;
    const wp = waterproofOn ? true : undefined;
    const trimmedNote = note.trim() || undefined;

    for (const line of lines) {
      addToCart(product.id, line.qty, {
        itemId: line.item?.id,
        waterproof: wp,
        size: twoSizes ? line.size : undefined,
        note: trimmedNote,
      });
    }
    // A custom-artwork upload is always its own distinct line.
    if (customUrl) {
      addToCart(product.id, 1, {
        customImageUrl: customUrl,
        waterproof: wp,
        size: twoSizes ? newSize : undefined,
        note: trimmedNote,
      });
    }

    setAdded(true);
    setTimeout(() => {
      onClose();
      openCart();
    }, 550);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name}
      style={style}
      className="relative z-10 grid max-h-[88vh] w-full max-w-3xl animate-pop overflow-hidden rounded-3xl border border-line-2 bg-surface shadow-2xl md:grid-cols-2"
    >
      <span className="absolute inset-x-0 top-0 z-10 h-1 md:hidden" style={{ background: "var(--c)" }} />

      <button
        type="button"
        onClick={onClose}
        aria-label={t("aria.close")}
        className="tap absolute end-3 top-3 z-20 grid h-9 w-9 place-items-center rounded-full bg-surface/80 text-ink-2 backdrop-blur transition hover:bg-surface-2 hover:text-ink"
      >
        <X size={18} />
      </button>

      {/* Media panel (desktop) */}
      <div
        className="relative hidden place-items-center overflow-hidden md:grid"
        style={{ background: "color-mix(in srgb, var(--c) 14%, var(--surface))" }}
      >
        <span className="absolute inset-y-0 start-0 z-10 w-1" style={{ background: "var(--c)" }} />
        {photos.length > 0 ? (
          wide && pictures("384px")
        ) : (
          <span className="text-[120px] drop-shadow-sm">{product.emoji}</span>
        )}
        {soldOut && (
          <span className="absolute bottom-12 z-20 rounded-full bg-ink px-4 py-2 text-xs font-bold text-surface">
            {t("badge.soldout")}
          </span>
        )}
        {/* One-photo products keep counting themselves, so the admin gets the
            same at-a-glance number here that each design gets in a package. */}
        {ready && isAdmin && !isPackage && product.stock != null && (
          <span
            className="absolute top-3 start-3 z-20 rounded-full bg-ink/90 px-2 py-0.5 text-[10px] font-black text-surface backdrop-blur-[1px]"
            title={t("dash.itemStock")}
          >
            {product.stock}
          </span>
        )}
      </div>

      {/* Details */}
      {/* pb-0: the bottom padding belongs to the sticky action bar at the end
          of this panel, so the bar can sit flush against the panel's edge. */}
      {/* overscroll-x: a swipe that begins just beside the picture mustn't be
          taken for the browser's "back", which is the same push in Arabic. */}
      <div className="flex max-h-[88vh] flex-col overflow-y-auto overscroll-x-contain p-6 pb-0">
        {/* mobile media */}
        {photos.length > 0 ? (
          <div className="mb-4 md:hidden">
            {/* Sized against the VIEWPORT, not a fixed step.
                A flat h-44 (176px) was the same slab on a 667px iPhone SE and
                on a 900px phone — too small to judge a sticker sheet by on
                either. 38vh gives the photo a real share of the screen, and the
                min/max keep it sane at both ends: never shorter than the old
                height, never so tall it pushes everything else out of reach.
                The price and the add button no longer depend on that anyway —
                they are pinned to the bottom of this panel. */}
            <div className="relative h-[38vh] max-h-72 min-h-44 overflow-hidden rounded-2xl">{!wide && pictures("100vw")}</div>
          </div>
        ) : (
          <div
            className="mb-4 grid h-28 place-items-center rounded-2xl text-6xl md:hidden"
            style={{ background: "color-mix(in srgb, var(--c) 14%, var(--surface))" }}
          >
            {product.emoji}
          </div>
        )}

        <h2 className="text-xl font-black leading-tight text-ink">{name}</h2>
        <p className="mt-0.5 text-sm text-ink-3">{sub}</p>
        {product.musicUrl && (
          <div className="mt-3">
            <ProductSound url={product.musicUrl} title={product.musicTitle} volume={product.musicVolume} />
          </div>
        )}
        {/* Live offer notes */}
        {(flash || bundle || sale.active) && (
          <div className="mt-3 space-y-1.5">
            {flash && flash.endsAt ? (
              /* The offer's name, what it takes off, and how long it lasts —
                 the timer alone never said how big the discount actually is. */
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-xl border border-brand-line bg-brand-soft px-3 py-2 text-[12px] font-bold text-brand">
                <span className="flex items-center gap-1.5">
                  <Tag size={13} />
                  {lang === "ar" ? flash.titleAr : flash.titleEn}
                </span>
                {sale.percent > 0 && (
                  <span
                    dir="ltr"
                    className="rounded-full bg-brand px-2 py-0.5 text-[11px] font-black text-white"
                  >
                    -{sale.percent}%
                  </span>
                )}
                <span className="ms-auto flex items-center gap-1.5">
                  {t("offer.endsIn")} <Countdown endsAt={flash.endsAt} />
                </span>
              </div>
            ) : (
              /* A standing discount has no timer, but still deserves saying. */
              sale.active && (
                <div className="flex items-center gap-1.5 rounded-xl border border-brand-line bg-brand-soft px-3 py-2 text-[12px] font-bold text-brand">
                  <Tag size={13} />
                  {t("offer.discount")} {sale.percent}%
                </div>
              )
            )}
            {bundle && (
              <div className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[12px] font-bold text-emerald-600">
                <Gift size={13} />
                {lang === "ar" ? bundle.titleAr : bundle.titleEn}
              </div>
            )}
          </div>
        )}

        {/* Two sizes: one for everything, before the designs it is for. */}
        {isPackage && twoSizes && (
          <div className="mt-4">
            <SizeForAll value={oneSize} onChange={sizeAll} prices={sizePrices} />
          </div>
        )}

        {/* Package: choose one or more designs */}
        {isPackage && (
          <div className="mt-4">
            <p className="mb-2 flex items-center justify-between text-xs font-bold text-ink-2">
              {t("product.chooseItems")}
              <span className="font-semibold text-ink-3">
                {selectedCount} {t("cart.pieces")}
              </span>
            </p>
            {/* Two sizes are counted in the card itself, which needs more room. */}
            <div className={`grid gap-2 ${twoSizes ? "grid-cols-3 sm:grid-cols-5 md:grid-cols-3" : "grid-cols-4"}`}>
              {product.items.map((it) => {
                const on = countOf(picksOf(it.id)) > 0;
                const itemName = lang === "ar" ? it.nameAr : it.nameEn;
                const priceOf = (size: PieceSize) => unitIn(it, size).toLocaleString("en-US");
                const out = !itemInStock(it);
                return (
                  <div
                    key={it.id}
                    /* Only a real mouse. An iPhone says "the mouse is over it"
                       at the start of a tap too, and when that changes the page
                       it takes the tap for a look and never clicks. */
                    onPointerEnter={(e) => e.pointerType === "mouse" && setPreviewId(it.id)}
                    className={`relative overflow-hidden rounded-xl border-2 transition ${
                      out ? "border-line-2 opacity-55 grayscale" : on ? "border-brand" : "border-line-2"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setPicks(it.id, on ? NO_PICKS : { ...NO_PICKS, [newSize]: 1 })}
                      aria-label={itemName || name}
                      aria-pressed={on}
                      disabled={out}
                      /* relative: what lies over the picture stays off the
                         counters under it, or it would take their taps. */
                      className={`tap block aspect-square w-full disabled:cursor-not-allowed ${twoSizes ? "relative" : ""}`}
                    >
                      <RetryImage
                        src={it.imageUrl}
                        alt={itemName || ""}
                        /* 160, not 80: the tile is ~80px CSS, so a 2× screen
                           was upscaling the old file and softening the one
                           thing these tiles exist to show. */
                        width={160}
                        height={160}
                        className="h-full w-full object-cover"
                        fallback={
                          <span
                            className="grid h-full w-full place-items-center text-2xl"
                            style={{ background: "color-mix(in srgb, var(--c) 14%, var(--surface))" }}
                          >
                            {product.emoji}
                          </span>
                        }
                      />
                      {on && !out && (
                        <span className="absolute inset-0 grid place-items-center bg-brand/25">
                          <span className="grid h-6 w-6 place-items-center rounded-full bg-brand text-white shadow">
                            <Check size={14} />
                          </span>
                        </span>
                      )}

                      {/* Sold out is the one stock fact a shopper gets to see:
                          it explains why the design can't be picked. The count
                          behind it is the shop's business, not theirs. */}
                      {out && (
                        <span className="absolute inset-0 grid place-items-center bg-[color-mix(in_srgb,var(--surface)_65%,transparent)]">
                          <span className="rounded-full bg-ink px-2 py-0.5 text-[9px] font-black text-surface">
                            {t("badge.soldout")}
                          </span>
                        </span>
                      )}

                      {/* Admin-only: how many are left, so stock can be tracked
                          from the same screen the shopper sees. */}
                      {ready && isAdmin && it.stock != null && !out && (
                        <span
                          className="absolute top-1 start-1 min-w-4 rounded-full bg-ink/90 px-1 text-center text-[9px] font-black text-surface backdrop-blur-[1px]"
                          title={t("dash.itemStock")}
                        >
                          {it.stock}
                        </span>
                      )}
                    </button>
                    {twoSizes ? (
                      <SizeCounts
                        inCard
                        name={itemName || name}
                        picks={picksOf(it.id)}
                        max={ceilingOf(it.id)}
                        prices={{ large: priceOf("large"), small: priceOf("small") }}
                        onChange={(next) => setPicks(it.id, next)}
                      />
                    ) : (
                      /* No stepper: with one size the tile only asks "do I want
                         this design", and the cart is where it is counted. */
                      <div className="flex items-center justify-between bg-surface px-1.5 py-1">
                        <span className="text-[9px] font-black" style={{ color: "var(--c)" }}>
                          {priceOf("large")}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* The same for a product by itself, in place of the one count below. */}
        {!isPackage && twoSizes && (
          <div className="mt-4">
            <p className="mb-2 text-xs font-bold text-ink-2">{t("product.sizeEach")}</p>
            <SizeCounts
              picks={picksOf(ITSELF)}
              max={ceilingOf(ITSELF)}
              prices={sizePrices}
              onChange={(next) => setPicks(ITSELF, next)}
            />
          </div>
        )}

        {/* The by-count ladder — exactly one of them, see `ladder` above. */}
        {ladder && (
          <PriceLadder
            rungs={ladder.rungs}
            count={ladder.count}
            hint={t(ladder.pooled ? "product.ladderPooled" : "product.ladderOwn")}
          />
        )}

        {/* Waterproof option — hidden entirely while the admin has the add-on
            switched off shop-wide (dashboard → Inventory). `waterproofOffered`
            also gates the price maths above, so a stale `waterproof` state can
            never keep charging a surcharge for something no longer on sale. */}
        {waterproofOffered && (
          <label className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-line-2 bg-surface-2/50 px-3.5 py-2.5">
            <span className="flex items-center gap-2 text-[13px] font-semibold text-ink">
              <Droplet size={16} className="text-brand" />
              {t("product.waterproofOption")}
              {product.waterproofSurcharge > 0 && (
                <span className="text-[11px] font-bold text-ink-3">
                  (+{formatPrice(product.waterproofSurcharge, lang)})
                </span>
              )}
            </span>
            <input
              type="checkbox"
              checked={waterproof}
              onChange={(e) => setWaterproof(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
          </label>
        )}

        {/* Custom artwork (posters) */}
        {product.allowCustomImage && (
          <div className="mt-4">
            <p className="text-xs font-bold text-ink-2">{t("product.customImage")}</p>
            <p className="mt-0.5 text-[11px] text-ink-3">{t("product.customImageHint")}</p>
            <input ref={customFileRef} type="file" accept="image/*" onChange={pickCustom} className="hidden" />
            {customUrl ? (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2">
                <RetryImage src={customUrl} alt="" width={48} height={48} className="h-12 w-12 rounded-lg object-cover" />
                <span className="flex-1 text-xs font-bold text-emerald-600">{t("product.customUploaded")}</span>
                <button
                  type="button"
                  onClick={() => setCustomUrl(null)}
                  aria-label={t("aria.close")}
                  className="tap grid h-8 w-8 place-items-center rounded-lg text-ink-3 transition hover:bg-surface-2 hover:text-brand"
                >
                  <X size={15} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => customFileRef.current?.click()}
                disabled={uploadingCustom}
                className="tap mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-surface-2/60 py-3.5 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand disabled:opacity-60"
              >
                <Plus size={16} />
                {uploadingCustom ? "…" : t("product.uploadCustom")}
              </button>
            )}
            {customError && (
              <p className="mt-2 rounded-xl bg-red-500/10 px-3 py-2 text-[11px] font-semibold leading-relaxed text-red-500">
                {t(customError)}
              </p>
            )}
          </div>
        )}

        {desc && <p className="mt-4 text-[13px] leading-relaxed text-ink-2">{desc}</p>}

        <div className="mt-4 flex items-center gap-4 text-xs font-semibold text-ink-2">
          <span className="flex items-center gap-1.5">
            <Truck size={15} className="text-brand" /> {t("footer.delivery")}
          </span>
        </div>

        {/* Notes — above the price now, because everything below this point is
            pinned to the bottom of the panel and a four-row textarea has no
            business taking up that space. */}
        <label className="mt-5 block text-xs font-bold text-ink-2">{t("product.notes")}</label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={4}
          placeholder={t("product.notesPlaceholder")}
          className="mt-2 min-h-28 w-full resize-y rounded-xl border border-line bg-surface-2 px-3.5 py-2.5 text-sm text-ink outline-none transition placeholder:text-ink-3 focus:border-brand focus:bg-surface"
        />

        {/* ---------------------------------------------------------------
            What it costs and how to buy it — pinned to the bottom of the
            panel, never scrolled away from.

            This block used to sit at the end of a long column: on a phone, a
            package with a dozen designs, an offer banner and a notes field put
            the price and the add button below the fold, so the one question
            the shopper came to answer ("how much, and how do I get it?")
            needed a scroll to reach. `sticky bottom-0` keeps both in view the
            whole time, and `-mx-6 px-6` lets the bar span the panel's padding
            so it reads as a bar rather than a floating card.

            The parent's bottom padding moved here (`pb-6`) — otherwise the bar
            would stick 24px up from the bottom edge and leave a strip of
            scrolling content showing underneath it.
            --------------------------------------------------------------- */}
        <div className="sticky bottom-0 z-10 -mx-6 mt-5 border-t border-line-2 bg-surface/95 px-6 pb-6 pt-4 backdrop-blur max-[359px]:px-4">
          {/* Price */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-2xl font-black" style={{ color: "var(--c)" }}>
              {formatPrice(displayTotal, lang)}
            </span>
            {showStruck && (
              <>
                <span className="text-sm font-bold text-ink-3 line-through">
                  {formatPrice(displayBase, lang)}
                </span>
                <span
                  dir="ltr"
                  className="rounded-full bg-brand px-2.5 py-1 text-[11px] font-black text-white"
                >
                  -{savedPercent}%
                </span>
              </>
            )}
            {displayFree > 0 && (
              <span className="rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-black text-white">
                {displayFree} {t("cart.free")}
              </span>
            )}
          </div>
          {savedAmount > 0 && (
            <p className="mt-1.5 text-[12px] font-bold text-emerald-600">
              {t("offer.youSave")} {formatPrice(savedAmount, lang)}
            </p>
          )}

          {/* Actions, on one line down to the narrowest phones */}
          <div className="mt-3 flex items-center gap-2 min-[380px]:gap-3">
            <button
              type="button"
              onClick={() => toggleWish(product.id)}
              aria-pressed={wished}
              aria-label={t("aria.favorites")}
              className={`tap grid h-12 w-12 shrink-0 place-items-center rounded-2xl border transition ${
                wished ? "border-brand bg-brand text-white" : "border-line text-ink-2 hover:border-brand hover:text-brand"
              }`}
            >
              <Heart size={20} filled={wished} />
            </button>

            {/* One thing in one size has a single count; anything else is
                counted above. Its own stock is the ceiling. */}
            {!isPackage && !twoSizes && (
              <QtyStepper
                value={picksOf(ITSELF).large}
                onChange={(q) => setPicks(ITSELF, { large: Math.max(1, q), small: 0 })}
                max={ceilingOf(ITSELF)}
              />
            )}

            <button
              type="button"
              onClick={handleAdd}
              disabled={!canAdd || uploadingCustom}
              className="tap cta flex h-12 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-2xl bg-brand px-1 text-[13px] font-bold text-white transition disabled:cursor-not-allowed disabled:bg-ink-3 min-[380px]:gap-2 min-[380px]:px-2 min-[380px]:text-sm sm:px-5"
            >
              {soldOut ? (
                t("product.soldout")
              ) : added ? (
                <>
                  <Check size={18} className="max-[359px]:hidden" /> {t("product.added")}
                </>
              ) : (
                <>
                  <Cart size={18} className="max-[359px]:hidden" /> {t("product.add")}
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* It moves this window's own pictures, so closing it leaves the one that
          was being looked at. */}
      {zoomed && photos.length > 0 && (
        <Lightbox images={photos} index={photoIndex} onIndex={showPhoto} onClose={() => setZoomed(false)} alt={name} />
      )}
    </div>
  );
}
