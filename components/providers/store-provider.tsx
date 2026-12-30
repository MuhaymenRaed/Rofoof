"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { translate, type DictKey, type Lang } from "@/lib/i18n";
import type {
  CategoryInfo,
  CustomCartRequest,
  FandomInfo,
  FeaturedGroup,
  ManualCartOrder,
  Offer,
  Product,
  SiteSettings,
  SubcategoryInfo,
  VolumeTier,
} from "@/lib/products";
import { stockCeilingFor } from "@/lib/products";
import {
  specialLineTotal,
  specialLineUnits,
  type PieceSize,
  type SpecialCartLine,
  type SpecialProduct,
} from "@/lib/special";
import type { SectionStyle } from "@/lib/sections";
import {
  customRequestTotal,
  linePricing,
  volumeUnitPrice,
  type LinePricing,
} from "@/lib/pricing";
import { useAuth } from "@/components/providers/auth-provider";
import { applyWishChanges, readWishChanges, wishChangesSent, writeWishChanges } from "@/lib/wish-changes";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface CartLine {
  /** product id */
  id: string;
  /** selected package item, when the product is a package */
  itemId?: string;
  qty: number;
  waterproof?: boolean;
  /** of a product sold in two sizes; absent = large */
  size?: PieceSize;
  customImageUrl?: string;
  note?: string;
}

/**
 * A line the catalogue no longer offers, kept only long enough to explain
 * itself. See "Cart vs. the catalogue" in the provider for why it exists.
 */
export interface RemovedCartLine {
  /** Product name when we still have it; null when the product itself is gone. */
  nameAr: string | null;
  nameEn: string | null;
}

export interface AddToCartOptions {
  itemId?: string;
  waterproof?: boolean;
  size?: PieceSize;
  customImageUrl?: string;
  note?: string;
}

/**
 * Hard ceiling on one line's quantity. place_order() clamps with
 * `least(99, qty)` and the checkout schema clamps to match, so the cart has to
 * stop here too — otherwise the stepper shows 150 and the order is placed for
 * 99, which the shopper only discovers on the invoice.
 */
export const MAX_LINE_QTY = 99;

/** Identity of a cart line: same product + item + waterproof + size merge together. */
export function cartLineKey(l: Pick<CartLine, "id" | "itemId" | "waterproof" | "size">): string {
  return `${l.id}::${l.itemId ?? ""}::${l.waterproof ? "wp" : ""}${l.size === "small" ? "::small" : ""}`;
}

/**
 * The most one line can hold. Lines of the same thing, a large one and a small
 * one, are made from one stock, so what the others hold is not there to take.
 */
export function lineCeiling(cart: CartLine[], line: CartLine, product: Product | undefined): number {
  const stock = stockCeilingFor(product, line.itemId);
  if (stock == null) return MAX_LINE_QTY;
  const key = cartLineKey(line);
  const others = cart.reduce(
    (n, l) => (l.id === line.id && l.itemId === line.itemId && cartLineKey(l) !== key ? n + l.qty : n),
    0,
  );
  return Math.min(MAX_LINE_QTY, Math.max(0, stock - others));
}

export interface AnnouncementSettings {
  ar: string;
  en: string;
  active: boolean;
}

interface StoreContextValue {
  // language
  lang: Lang;
  dir: "rtl" | "ltr";
  toggleLang: () => void;
  t: (key: DictKey) => string;
  // catalog (fetched server-side, injected here)
  products: Product[];
  categories: CategoryInfo[];
  /** second-level taxonomy nested under categories (third store filter) */
  subcategories: SubcategoryInfo[];
  fandoms: FandomInfo[];
  /** admin-made home-page showcase rails (drives the star picker on cards) */
  featuredGroups: FeaturedGroup[];
  offers: Offer[];
  /** GLOBAL by-count price ladder, shared across packages/categories */
  volumeTiers: VolumeTier[];
  /** delivery fees + landing stats + season + home note */
  siteSettings: SiteSettings;
  /**
   * Overlay an admin's just-saved settings on the server snapshot, so the
   * season switch and the home-page note show their new state at once instead
   * of after the settings cache next revalidates.
   */
  patchSiteSettings: (patch: Partial<SiteSettings>) => void;
  /**
   * Wall clock for offer expiry, or null until mounted. Reading the clock while
   * the page prerenders is not allowed, so anything rendered there (product
   * cards) trusts the server's offer snapshot first and re-checks on mount.
   */
  now: number | null;
  getProduct: (id: string) => Product | undefined;
  categoryLabel: (code: string) => string;
  /** display-only pricing for a cart line (server recomputes at checkout) */
  pricingFor: (line: CartLine) => LinePricing;
  // announcement bar
  announcement: string | null;
  announcementSettings: AnnouncementSettings;
  setAnnouncementSettings: (next: AnnouncementSettings) => void;
  // cart
  cart: CartLine[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (id: string, qty?: number, opts?: AddToCartOptions) => void;
  setQty: (lineKey: string, qty: number) => void;
  /** Make a line large or small. It joins the line that is that already. */
  setLineSize: (lineKey: string, size: PieceSize) => void;
  removeFromCart: (lineKey: string) => void;
  clearCart: () => void;
  /** Lines dropped because the catalogue stopped offering them. */
  removedLines: RemovedCartLine[];
  /** Acknowledge the removal notice. */
  clearRemovedLines: () => void;
  /**
   * Drop every line carrying this product id, design uuid or special-product
   * id. Called when checkout itself reports one as unavailable — see
   * placeOrderAction.
   */
  dropUnavailable: (id: string) => boolean;
  /** classic custom requests in baskets from before special orders; nothing
   *  makes new ones, but they can still be ordered or removed */
  customRequests: CustomCartRequest[];
  removeCustomRequest: (id: string) => void;
  /** admin-only manual order lines queued in the cart */
  manualOrders: ManualCartOrder[];
  addManualOrder: (order: Omit<ManualCartOrder, "id">) => void;
  removeManualOrder: (id: string) => void;
  /** special orders (/special) queued in the cart */
  specialOrders: SpecialCartLine[];
  addSpecialOrder: (line: Omit<SpecialCartLine, "id">) => void;
  removeSpecialOrder: (id: string) => void;
  // wishlist
  wishlist: string[];
  isWished: (id: string) => boolean;
  toggleWish: (id: string) => void;
  // cart drawer
  cartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  // quick view modal
  quickView: Product | null;
  openQuickView: (id: string) => void;
  closeQuickView: () => void;
  /** what /special offers: the admin's special products */
  specialProducts: SpecialProduct[];
  getSpecial: (id: string) => SpecialProduct | undefined;
  /** each section's banner, falling shapes and music, by section code */
  sectionStyles: Record<string, SectionStyle>;
  // admin-only manual order modal
  manualOpen: boolean;
  openManual: () => void;
  closeManual: () => void;
}

/* ---------------------------- Context splitting ---------------------------
 * One context carrying all of this would re-render every consumer whenever any
 * part of it changed — and `ProductCard` is a consumer, of which a busy page has
 * over a hundred. Opening the cart drawer, adding a line, or the offer clock
 * ticking once a minute all used to re-render every card on screen, each one
 * re-running discountView() over every live offer. That is the site's lag.
 *
 * So the value is split by how often each part changes, and components subscribe
 * only to what they actually read. The split is what makes the cheap
 * interactions cheap; `useStore()` below still exposes the whole thing for the
 * many components where a re-render costs nothing.
 * ------------------------------------------------------------------------- */

/** Callbacks. Stable for the life of the session, so this never invalidates. */
type ActionsValue = Pick<
  StoreContextValue,
  | "toggleLang"
  | "addToCart"
  | "setQty"
  | "setLineSize"
  | "removeFromCart"
  | "clearCart"
  | "clearRemovedLines"
  | "dropUnavailable"
  | "removeCustomRequest"
  | "addManualOrder"
  | "removeManualOrder"
  | "addSpecialOrder"
  | "removeSpecialOrder"
  | "toggleWish"
  | "openCart"
  | "closeCart"
  | "openQuickView"
  | "closeQuickView"
  | "openManual"
  | "closeManual"
  | "setAnnouncementSettings"
  | "patchSiteSettings"
>;

/** Catalog + language + clock: server-injected or slow-moving. */
type CatalogValue = Pick<
  StoreContextValue,
  | "lang"
  | "dir"
  | "t"
  | "products"
  | "categories"
  | "subcategories"
  | "fandoms"
  | "featuredGroups"
  | "offers"
  | "volumeTiers"
  | "siteSettings"
  | "specialProducts"
  | "getSpecial"
  | "sectionStyles"
  | "now"
  | "getProduct"
  | "categoryLabel"
  | "announcement"
  | "announcementSettings"
>;

/** The basket. Changes on every quantity tap — deliberately narrow. */
type CartValue = Pick<
  StoreContextValue,
  | "cart"
  | "customRequests"
  | "manualOrders"
  | "specialOrders"
  | "cartCount"
  | "cartSubtotal"
  | "pricingFor"
  | "removedLines"
>;

/** Its own context so hearting one product doesn't touch the cart's consumers. */
type WishlistValue = Pick<StoreContextValue, "wishlist" | "isWished">;

/** Overlay flags. Separated from the openers, which are stable actions. */
type UiValue = Pick<StoreContextValue, "cartOpen" | "quickView" | "manualOpen">;

const ActionsContext = createContext<ActionsValue | null>(null);
const CatalogContext = createContext<CatalogValue | null>(null);
const CartContext = createContext<CartValue | null>(null);
const WishlistContext = createContext<WishlistValue | null>(null);
const UiContext = createContext<UiValue | null>(null);

function useCtx<T>(ctx: React.Context<T | null>, name: string): T {
  const value = useContext(ctx);
  if (!value) throw new Error(`${name} must be used within <StoreProvider>`);
  return value;
}

/** Stable callbacks only — subscribing to these never causes a re-render. */
export function useStoreActions(): ActionsValue {
  return useCtx(ActionsContext, "useStoreActions");
}

/** Catalog, language and the offer clock. */
export function useCatalog(): CatalogValue {
  return useCtx(CatalogContext, "useCatalog");
}

export function useCartState(): CartValue {
  return useCtx(CartContext, "useCartState");
}

export function useWishlist(): WishlistValue {
  return useCtx(WishlistContext, "useWishlist");
}

export function useUi(): UiValue {
  return useCtx(UiContext, "useUi");
}

const LS = {
  lang: "rofoof.lang",
  cart: "rofoof.cart",
  wish: "rofoof.wish",
  custom: "rofoof.custom",
  manual: "rofoof.manual",
  special: "rofoof.special",
};

// Stable defaults: a fresh [] or {} per render would change the catalogue
// context's identity and re-render every card on the page.
const NO_SPECIALS: SpecialProduct[] = [];
const NO_STYLES: Record<string, SectionStyle> = {};

export function StoreProvider({
  children,
  products,
  categories,
  subcategories,
  fandoms,
  featuredGroups = [],
  offers,
  volumeTiers,
  siteSettings: serverSettings,
  specialProducts = NO_SPECIALS,
  sectionStyles = NO_STYLES,
  initialAnnouncement,
}: {
  children: ReactNode;
  products: Product[];
  categories: CategoryInfo[];
  subcategories: SubcategoryInfo[];
  fandoms: FandomInfo[];
  featuredGroups?: FeaturedGroup[];
  offers: Offer[];
  volumeTiers: VolumeTier[];
  siteSettings: SiteSettings;
  specialProducts?: SpecialProduct[];
  sectionStyles?: Record<string, SectionStyle>;
  initialAnnouncement: AnnouncementSettings | null;
}) {
  const { user, ready: authReady } = useAuth();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  const [lang, setLang] = useState<Lang>("ar");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customRequests, setCustomRequests] = useState<CustomCartRequest[]>([]);
  const [manualOrders, setManualOrders] = useState<ManualCartOrder[]>([]);
  const [specialOrders, setSpecialOrders] = useState<SpecialCartLine[]>([]);
  const [removedLines, setRemovedLines] = useState<RemovedCartLine[]>([]);
  /** Latest cart, readable from a stable callback without widening its deps. */
  const cartRef = useRef<CartLine[]>([]);
  const specialRef = useRef<SpecialCartLine[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  // Latest wishlist without making every consumer re-subscribe — lets the DB
  // sync read current state without living inside a state updater.
  const wishlistRef = useRef<string[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [quickViewId, setQuickViewId] = useState<string | null>(null);
  const [manualOpen, setManualOpen] = useState(false);
  const [ann, setAnn] = useState<AnnouncementSettings>(
    initialAnnouncement ?? { ar: "", en: "", active: false },
  );
  const [now, setNow] = useState<number | null>(null);

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const getProduct = useCallback((id: string) => productMap.get(id), [productMap]);

  const specialMap = useMemo(() => new Map(specialProducts.map((p) => [p.id, p])), [specialProducts]);
  const getSpecial = useCallback((id: string) => specialMap.get(id), [specialMap]);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.code, c])), [categories]);

  // --- hydrate persisted state from localStorage
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const storedLang = localStorage.getItem(LS.lang) as Lang | null;
      const storedCart = localStorage.getItem(LS.cart);
      const storedWish = localStorage.getItem(LS.wish);
      const storedCustom = localStorage.getItem(LS.custom);
      const storedManual = localStorage.getItem(LS.manual);
      const storedSpecial = localStorage.getItem(LS.special);
      if (storedLang) setLang(storedLang);
      if (storedCart) setCart(JSON.parse(storedCart));
      if (storedWish) setWishlist(JSON.parse(storedWish));
      if (storedCustom) setCustomRequests(JSON.parse(storedCustom));
      if (storedManual) setManualOrders(JSON.parse(storedManual));
      if (storedSpecial) setSpecialOrders(JSON.parse(storedSpecial));
    } catch {
      /* ignore */
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  /* ------------------------- Cart vs. the catalogue -------------------------
   * A basket lives in localStorage indefinitely, and the catalogue moves under
   * it: hiding a product sets is_active=false (the admin's "delete" is a soft
   * one), and a package design can be retired on its own the same way. The
   * storefront only ever loads active, undeleted rows, so such a line stops
   * resolving — and the cart used to handle that by rendering NOTHING for it
   * (`if (!product) return null`) while still counting its qty in the badge,
   * pricing it at 0, and sending it to checkout anyway.
   *
   * place_order() looks every line up with `is_active and not is_deleted` and
   * raises `invalid_product` / `invalid_item`, which surfaced as the generic
   * "couldn't place the order, try again". The shopper could not act on it:
   * the line they had to remove was invisible, so every retry failed the same
   * way and the sale was lost.
   *
   * So drop those lines here, the moment the catalogue says they are gone, and
   * say so. The rest of the basket still checks out, which is the whole point.
   * ------------------------------------------------------------------------ */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    // Never prune against a catalogue we failed to load. getProducts() degrades
    // to [] on any transient DB/network error (see lib/data/catalog.ts), and
    // pruning against that would empty every basket on the site over one blip.
    if (products.length === 0) return;

    const resolves = (l: CartLine) => {
      const p = productMap.get(l.id);
      if (!p) return false;
      // A design that was retired on its own: the product still stands, so the
      // line renders and looks normal — priced at the base product price —
      // and only checkout knows it can't be ordered.
      return !l.itemId || p.items.some((i) => i.id === l.itemId);
    };

    const gone = cart.filter((l) => !resolves(l));
    if (gone.length === 0) return;

    setCart((prev) => prev.filter(resolves));
    setRemovedLines((prev) => [
      ...prev,
      ...gone.map((l) => {
        const p = productMap.get(l.id);
        return { nameAr: p?.nameAr ?? null, nameEn: p?.nameEn ?? null };
      }),
    ]);
  }, [cart, products, productMap]);

  // The same promise for special orders: one whose product the admin has since
  // hidden can't be placed, so it leaves the basket and says so. Only against a
  // list that actually loaded — an empty one is a failed read or a shop with no
  // special product, and neither is a reason to empty anybody's basket.
  useEffect(() => {
    if (specialProducts.length === 0) return;
    const gone = specialOrders.filter((l) => !specialMap.has(l.specialId));
    if (gone.length === 0) return;
    setSpecialOrders((prev) => prev.filter((l) => specialMap.has(l.specialId)));
    setRemovedLines((prev) => [
      ...prev,
      ...gone.map((l) => ({ nameAr: l.nameAr, nameEn: l.nameEn || l.nameAr })),
    ]);
  }, [specialOrders, specialProducts.length, specialMap]);
  /* eslint-enable react-hooks/set-state-in-effect */

  // --- real clock, once we're past the prerender (see `now` on the context).
  // Re-read every minute so a flash sale that lapses while the shopper is
  // browsing stops advertising a price they can no longer get.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  // --- reflect language / direction onto <html>
  const dir = lang === "ar" ? "rtl" : "ltr";
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    try {
      localStorage.setItem(LS.lang, lang);
    } catch {}
  }, [lang, dir]);

  // --- persist cart / wishlist
  useEffect(() => {
    try {
      cartRef.current = cart;
      localStorage.setItem(LS.cart, JSON.stringify(cart));
    } catch {}
  }, [cart]);
  useEffect(() => {
    try {
      localStorage.setItem(LS.custom, JSON.stringify(customRequests));
    } catch {}
  }, [customRequests]);
  useEffect(() => {
    try {
      localStorage.setItem(LS.manual, JSON.stringify(manualOrders));
    } catch {}
  }, [manualOrders]);
  useEffect(() => {
    specialRef.current = specialOrders;
    try {
      localStorage.setItem(LS.special, JSON.stringify(specialOrders));
    } catch {}
  }, [specialOrders]);
  useEffect(() => {
    wishlistRef.current = wishlist;
    try {
      localStorage.setItem(LS.wish, JSON.stringify(wishlist));
    } catch {}
  }, [wishlist]);

  // --- lock body scroll while an overlay is open
  useEffect(() => {
    const open = cartOpen || quickViewId !== null;
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [cartOpen, quickViewId]);

  // --- favorites belong to the signed-in account (never leak between users
  // sharing a browser — e.g. an admin testing, then a real customer).
  // Signed in, the DB decides; this device adds only the hearts tapped on it
  // (lib/wish-changes.ts), a guest's from before signing in included.
  // On logout: wipe the wishlist from this device so it can't bleed into
  // whichever account signs in here next.
  const userId = user?.id;
  const prevUserIdRef = useRef<string | undefined>(undefined);
  /** Hearts tapped since the page opened: they beat a list read before the tap. */
  const tappedRef = useRef<Record<string, boolean>>({});
  /** One sending at a time, so a heart on and off again lands in that order. */
  const sendingRef = useRef<Promise<void>>(Promise.resolve());

  /** Send this device's unconfirmed hearts. What doesn't arrive waits for the
   *  next page, or for the connection to return. */
  const sendWishes = useCallback(
    (uid: string) => {
      const send = async (on: boolean, list: string[]): Promise<void> => {
        if (list.length === 0) return;
        // favorites uses soft delete, so an un-hearted row stays behind and a
        // re-hearted one is brought back.
        const { error } = on
          ? await supabase
              .from("favorites")
              .upsert(list.map((id) => ({ user_id: uid, product_id: id, is_deleted: false, deleted_at: null })))
          : await supabase
              .from("favorites")
              .update({ is_deleted: true, deleted_at: new Date().toISOString() })
              .eq("user_id", uid)
              .in("product_id", list);
        // A product that no longer exists can't be a favourite: 23503 refuses
        // the whole batch, so find it alone and let it go.
        const gone = error?.code === "23503";
        if (gone && list.length > 1) {
          await Promise.all(list.map((id) => send(on, [id])));
          return;
        }
        if (error && !gone) {
          console.error("[favorites] sync failed:", error.message);
          return;
        }
        wishChangesSent(uid, Object.fromEntries(list.map((id) => [id, on])));
      };
      sendingRef.current = sendingRef.current.then(async () => {
        const pending = readWishChanges();
        if (!pending || pending.of !== uid) return;
        const ids = Object.keys(pending.set);
        await Promise.all([
          send(true, ids.filter((id) => pending.set[id])),
          send(false, ids.filter((id) => !pending.set[id])),
        ]);
      });
    },
    [supabase],
  );

  useEffect(() => {
    const previousUserId = prevUserIdRef.current;
    prevUserIdRef.current = userId;

    if (!userId) {
      if (previousUserId) {
        setWishlist([]);
        setCart([]);
        // Manual lines are an admin-only instrument. Signing out has to take
        // them with it, or a queued one would still be sitting in the basket
        // for whoever uses this browser next — and place_order would refuse it
        // anyway, leaving them with a cart that can't be checked out.
        setManualOrders([]);
        // Special orders carry this person's own pictures, and may carry a
        // price only an admin can use.
        setSpecialOrders([]);
        tappedRef.current = {};
        writeWishChanges(null);
        try {
          localStorage.removeItem(LS.wish);
          localStorage.removeItem(LS.cart);
          localStorage.removeItem(LS.manual);
          localStorage.removeItem(LS.special);
        } catch {}
      } else if (authReady && !readWishChanges()) {
        // A guest from before their hearts were noted down: the list is theirs.
        writeWishChanges({ of: null, set: Object.fromEntries(wishlistRef.current.map((id) => [id, true])) });
      }
      return;
    }

    // From here the device's changes are this account's. A guest's come along;
    // another account's do not.
    if (previousUserId && previousUserId !== userId) tappedRef.current = {};
    const held = readWishChanges();
    writeWishChanges({ of: userId, set: held && (held.of === null || held.of === userId) ? held.set : {} });

    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("favorites")
        .select("product_id")
        .eq("user_id", userId)
        .eq("is_deleted", false);
      if (error) {
        // Never silent: a rejected read/write here is exactly why favorites
        // could look saved until the next reload.
        console.error("[favorites] load failed:", error.message);
        return;
      }
      if (!active || !data) return;
      setWishlist(
        applyWishChanges(
          data.map((r) => r.product_id),
          { ...readWishChanges()?.set, ...tappedRef.current },
        ),
      );
      sendWishes(userId);
    })();
    const online = () => sendWishes(userId);
    window.addEventListener("online", online);
    return () => {
      active = false;
      window.removeEventListener("online", online);
    };
  }, [userId, authReady, supabase, sendWishes]);

  const toggleLang = useCallback(() => setLang((l) => (l === "ar" ? "en" : "ar")), []);
  const t = useCallback((key: DictKey) => translate(key, lang), [lang]);

  const categoryLabel = useCallback(
    (code: string) => {
      const c = categoryMap.get(code);
      if (!c) return code;
      return lang === "ar" ? c.nameAr : c.nameEn;
    },
    [categoryMap, lang],
  );

  const addToCart = useCallback(
    (id: string, qty = 1, opts?: AddToCartOptions) => {
      setCart((prev) => {
        const next: CartLine = {
          id,
          itemId: opts?.itemId,
          qty,
          waterproof: opts?.waterproof,
          size: opts?.size,
          customImageUrl: opts?.customImageUrl,
          note: opts?.note,
        };
        // Adding the same line again ADDS to it, so the ceiling has to be
        // checked on the way in too — otherwise pressing "add" five times gets
        // past a cap the stepper would have refused in one step.
        const ceiling = lineCeiling(prev, next, productMap.get(id));
        const cap = (n: number) => Math.min(n, ceiling);
        const key = cartLineKey(next);
        const existing = prev.find((l) => cartLineKey(l) === key);
        if (existing) {
          return prev.map((l) =>
            cartLineKey(l) === key
              ? {
                  ...l,
                  qty: cap(l.qty + qty),
                  note: opts?.note ?? l.note,
                  customImageUrl: opts?.customImageUrl ?? l.customImageUrl,
                }
              : l,
          );
        }
        return ceiling > 0 ? [...prev, { ...next, qty: cap(qty) }] : prev;
      });
    },
    [productMap],
  );

  /**
   * Every quantity change in the cart funnels through here, which is why the
   * stock ceiling is enforced HERE rather than in the stepper. A cap that lives
   * in one control is a cap the next control forgets; this one holds however
   * the number is arrived at.
   */
  const setQty = useCallback(
    (lineKey: string, qty: number) => {
      setCart((prev) =>
        qty <= 0
          ? prev.filter((l) => cartLineKey(l) !== lineKey)
          : prev.map((l) => {
              if (cartLineKey(l) !== lineKey) return l;
              return { ...l, qty: Math.max(1, Math.min(qty, lineCeiling(prev, l, productMap.get(l.id)))) };
            }),
      );
    },
    [productMap],
  );

  const setLineSize = useCallback((lineKey: string, size: PieceSize) => {
    setCart((prev) => {
      const line = prev.find((l) => cartLineKey(l) === lineKey);
      if (!line) return prev;
      const next = { ...line, size };
      const key = cartLineKey(next);
      if (key === lineKey) return prev;
      const twin = prev.find((l) => cartLineKey(l) === key);
      if (!twin) return prev.map((l) => (l === line ? next : l));
      // Both were already counted against the stock, so together they fit it.
      const both = {
        ...twin,
        qty: Math.min(MAX_LINE_QTY, twin.qty + line.qty),
        note: twin.note ?? line.note,
        customImageUrl: twin.customImageUrl ?? line.customImageUrl,
      };
      return prev.filter((l) => l !== line).map((l) => (l === twin ? both : l));
    });
  }, []);

  const removeFromCart = useCallback((lineKey: string) => {
    setCart((prev) => prev.filter((l) => cartLineKey(l) !== lineKey));
  }, []);

  const clearRemovedLines = useCallback(() => setRemovedLines([]), []);

  /**
   * Checkout's own verdict, which beats ours: the catalogue this browser holds
   * is cached for up to five minutes, so a product hidden a moment ago still
   * resolves here and the reconcile above keeps the line. place_order() names
   * the id it refused, and this drops it, so pressing Order again goes through
   * instead of failing identically until the cache turns over.
   *
   * Returns whether anything was actually removed, so a caller relying on this
   * to explain a failure can fall back when it explains nothing.
   */
  const dropUnavailable = useCallback((id: string) => {
    // Read through a ref, not the updater: appending the notice from inside a
    // setCart callback would run twice under StrictMode's double-invoke and
    // report one removal as two.
    const gone = cartRef.current.filter((l) => l.id === id || l.itemId === id);
    const goneSpecials = specialRef.current.filter((l) => l.specialId === id);
    if (gone.length === 0 && goneSpecials.length === 0) return false;
    setCart((prev) => prev.filter((l) => l.id !== id && l.itemId !== id));
    setSpecialOrders((prev) => prev.filter((l) => l.specialId !== id));
    setRemovedLines((prev) => [
      ...prev,
      ...gone.map((l) => {
        const p = productMap.get(l.id);
        return { nameAr: p?.nameAr ?? null, nameEn: p?.nameEn ?? null };
      }),
      ...goneSpecials.map((l) => ({ nameAr: l.nameAr, nameEn: l.nameEn || l.nameAr })),
    ]);
    return true;
  }, [productMap]);

  /**
   * Clears products, queued custom requests AND manual lines — used after a
   * successful order, so the whole basket goes at once.
   */
  const clearCart = useCallback(() => {
    setCart([]);
    setCustomRequests([]);
    setManualOrders([]);
    setSpecialOrders([]);
  }, []);

  const addSpecialOrder = useCallback((line: Omit<SpecialCartLine, "id">) => {
    setSpecialOrders((prev) => [...prev, { ...line, id: crypto.randomUUID() }]);
  }, []);
  const removeSpecialOrder = useCallback((id: string) => {
    setSpecialOrders((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const removeCustomRequest = useCallback((id: string) => {
    setCustomRequests((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const addManualOrder = useCallback((order: Omit<ManualCartOrder, "id">) => {
    setManualOrders((prev) => [...prev, { ...order, id: crypto.randomUUID() }]);
  }, []);

  const removeManualOrder = useCallback((id: string) => {
    setManualOrders((prev) => prev.filter((m) => m.id !== id));
  }, []);

  const isWished = useCallback((id: string) => wishlist.includes(id), [wishlist]);
  const toggleWish = useCallback(
    (id: string) => {
      setWishlist((prev) => {
        const has = prev.includes(id);
        return has ? prev.filter((w) => w !== id) : [...prev, id];
      });

      // Noted down outside the state updater (updaters must stay pure — React
      // can invoke them twice), then sent if there is an account to send it to.
      const on = !wishlistRef.current.includes(id);
      tappedRef.current = { ...tappedRef.current, [id]: on };
      const held = readWishChanges();
      writeWishChanges({ of: userId ?? held?.of ?? null, set: { ...held?.set, [id]: on } });
      if (userId) sendWishes(userId);
    },
    [userId, sendWishes],
  );

  const openCart = useCallback(() => setCartOpen(true), []);
  const closeCart = useCallback(() => setCartOpen(false), []);
  const openQuickView = useCallback((id: string) => setQuickViewId(id), []);
  const closeQuickView = useCallback(() => setQuickViewId(null), []);
  const openManual = useCallback(() => setManualOpen(true), []);
  const closeManual = useCallback(() => setManualOpen(false), []);

  const setAnnouncementSettings = useCallback((next: AnnouncementSettings) => setAnn(next), []);

  const [settingsPatch, setSettingsPatch] = useState<Partial<SiteSettings>>({});
  const patchSiteSettings = useCallback(
    (patch: Partial<SiteSettings>) => setSettingsPatch((prev) => ({ ...prev, ...patch })),
    [],
  );
  // Identity only changes when the server snapshot or a patch does, so the
  // catalog context below stays as stable as it was.
  const siteSettings = useMemo(
    () => (Object.keys(settingsPatch).length ? { ...serverSettings, ...settingsPatch } : serverSettings),
    [serverSettings, settingsPatch],
  );

  // Total count of volume-priced pieces across the WHOLE cart. Mirrors the
  // server, so items picked from different packages/categories accumulate into
  // one shared tier (1 from pack A + 2 from pack B → the 3-piece price).
  const volumeCount = useMemo(
    () =>
      cart.reduce((n, l) => {
        const p = productMap.get(l.id);
        return p?.volumePriced ? n + l.qty : n;
      }, 0),
    [cart, productMap],
  );

  // Display-only pricing per line (volume ladder, tiers, item price, flash %,
  // fixed off, waterproof surcharge, bundle freebies). place_order recomputes.
  const pricingFor = useCallback(
    (line: CartLine): LinePricing => {
      const p = productMap.get(line.id);
      if (!p) return { unit: 0, free: 0, total: 0 };
      const item = line.itemId ? p.items.find((i) => i.id === line.itemId) ?? null : null;
      const volumeUnit = p.volumePriced
        ? volumeUnitPrice(volumeCount, volumeTiers) ?? undefined
        : undefined;
      return linePricing(
        p,
        line.qty,
        { item, waterproof: line.waterproof, size: line.size, volumeUnit },
        offers,
        now,
      );
    },
    [productMap, offers, volumeCount, volumeTiers, now],
  );

  // Counts/totals span products, queued custom requests (one piece per uploaded
  // image) AND admin manual lines (one piece each), so the badge and cart
  // summary reflect the whole basket.
  const cartCount = useMemo(
    () =>
      cart.reduce((n, l) => n + l.qty, 0) +
      customRequests.reduce((n, r) => n + r.images.length, 0) +
      manualOrders.length +
      specialOrders.reduce((n, l) => n + specialLineUnits(l), 0),
    [cart, customRequests, manualOrders, specialOrders],
  );
  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, l) => sum + pricingFor(l).total, 0) +
      customRequests.reduce((sum, r) => sum + customRequestTotal(r), 0) +
      manualOrders.reduce((sum, m) => sum + m.price, 0) +
      specialOrders.reduce((sum, l) => sum + specialLineTotal(l, specialMap.get(l.specialId)), 0),
    [cart, customRequests, manualOrders, specialOrders, specialMap, pricingFor],
  );
  const quickView = quickViewId ? productMap.get(quickViewId) ?? null : null;

  const announcement = useMemo(() => {
    if (!ann.active) return null;
    const text = lang === "ar" ? ann.ar : ann.en;
    return text?.trim() ? text : null;
  }, [ann, lang]);

  /* --------------------------- Memoized sub-values -------------------------
   * Each of these must only change when something it actually contains does.
   * An unmemoized object here would defeat the whole split — every consumer of
   * every context would re-render on every StoreProvider render, which is the
   * behaviour being fixed. */

  const actions = useMemo<ActionsValue>(
    () => ({
      toggleLang,
      addToCart,
      setQty,
      setLineSize,
      removeFromCart,
      clearCart,
      clearRemovedLines,
      dropUnavailable,
      removeCustomRequest,
      addManualOrder,
      removeManualOrder,
      addSpecialOrder,
      removeSpecialOrder,
      toggleWish,
      openCart,
      closeCart,
      openQuickView,
      closeQuickView,
      openManual,
      closeManual,
      setAnnouncementSettings,
      patchSiteSettings,
    }),
    // Every entry is a useCallback; only addToCart/setQty (productMap) and
    // toggleWish (signed-in user) can change at all, and neither does during
    // ordinary browsing.
    [
      toggleLang,
      addToCart,
      setQty,
      setLineSize,
      removeFromCart,
      clearCart,
      clearRemovedLines,
      dropUnavailable,
      removeCustomRequest,
      addManualOrder,
      removeManualOrder,
      addSpecialOrder,
      removeSpecialOrder,
      toggleWish,
      openCart,
      closeCart,
      openQuickView,
      closeQuickView,
      openManual,
      closeManual,
      setAnnouncementSettings,
      patchSiteSettings,
    ],
  );

  const catalog = useMemo<CatalogValue>(
    () => ({
      lang,
      dir,
      t,
      products,
      categories,
      subcategories,
      fandoms,
      featuredGroups,
      offers,
      volumeTiers,
      siteSettings,
      specialProducts,
      getSpecial,
      sectionStyles,
      now,
      getProduct,
      categoryLabel,
      announcement,
      announcementSettings: ann,
    }),
    [
      lang,
      dir,
      t,
      products,
      categories,
      subcategories,
      fandoms,
      featuredGroups,
      offers,
      volumeTiers,
      siteSettings,
      specialProducts,
      getSpecial,
      sectionStyles,
      now,
      getProduct,
      categoryLabel,
      announcement,
      ann,
    ],
  );

  const cartValue = useMemo<CartValue>(
    () => ({
      cart,
      customRequests,
      manualOrders,
      specialOrders,
      cartCount,
      cartSubtotal,
      pricingFor,
      removedLines,
    }),
    [
      cart,
      customRequests,
      manualOrders,
      specialOrders,
      cartCount,
      cartSubtotal,
      pricingFor,
      removedLines,
    ],
  );

  const wishlistValue = useMemo<WishlistValue>(
    () => ({ wishlist, isWished }),
    [wishlist, isWished],
  );

  const ui = useMemo<UiValue>(
    () => ({ cartOpen, quickView, manualOpen }),
    [cartOpen, quickView, manualOpen],
  );

  // Nesting order is irrelevant to correctness — they're independent — but the
  // stable one is outermost so it never re-renders the others.
  return (
    <ActionsContext.Provider value={actions}>
      <CatalogContext.Provider value={catalog}>
        <WishlistContext.Provider value={wishlistValue}>
          <CartContext.Provider value={cartValue}>
            <UiContext.Provider value={ui}>{children}</UiContext.Provider>
          </CartContext.Provider>
        </WishlistContext.Provider>
      </CatalogContext.Provider>
    </ActionsContext.Provider>
  );
}

/**
 * The whole store in one object.
 *
 * Subscribes to every context, so a consumer re-renders whenever ANY part of the
 * store changes. That is fine — and simplest — for the many components that
 * exist once on a page: modals, the header, the dashboard views. It is not fine
 * for anything rendered per product; those use the narrow hooks above, and
 * `ProductCard` is the reason they exist.
 */
export function useStore(): StoreContextValue {
  const actions = useStoreActions();
  const catalog = useCatalog();
  const cart = useCartState();
  const wishlist = useWishlist();
  const ui = useUi();
  return useMemo(
    () => ({ ...actions, ...catalog, ...cart, ...wishlist, ...ui }),
    [actions, catalog, cart, wishlist, ui],
  );
}
