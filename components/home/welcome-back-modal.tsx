"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useCatalog, useStoreActions } from "@/components/providers/store-provider";
import { ProductMedia } from "@/components/ui/product-media";
import { X } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import { lowestPrice, type Product } from "@/lib/products";

const PER_SHELF = 3;
const SHELVES = 2;

/** One shelf: the products standing on it, their price tags along its edge. */
function Shelf({ products, onOpen }: { products: Product[]; onOpen: (id: string) => void }) {
  const { lang } = useCatalog();
  return (
    <div className="shelf relative pb-4">
      <ul className="flex justify-center gap-3 px-3">
        {products.map((p) => {
          const name = lang === "ar" ? p.nameAr : p.nameEn || p.nameAr;
          return (
            <li key={p.id} className="min-w-0 flex-1 basis-0 max-w-[31%]">
              <button
                type="button"
                onClick={() => onOpen(p.id)}
                aria-label={`${name}، ${formatPrice(lowestPrice(p), lang)}`}
                className="tap group block w-full"
              >
                <span className="relative block aspect-square overflow-hidden rounded-t-2xl rounded-b-md bg-surface-2">
                  <ProductMedia product={p} name={name} sizes="(max-width: 640px) 28vw, 130px" emojiClassName="text-3xl" />
                </span>
                <span className="relative z-10 mx-auto mt-1 block w-fit max-w-full truncate rounded-md border border-line-2 bg-surface px-2 py-0.5 text-[10px] font-black tabular-nums text-ink transition group-hover:text-brand">
                  {formatPrice(lowestPrice(p), lang)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * "We missed you": the products added while someone was away, on the shelves the
 * shop is named after. One tap opens a product; the button opens all of them.
 */
export function WelcomeBackModal({ productIds, onClose }: { productIds: string[]; onClose: () => void }) {
  const { t, getProduct } = useCatalog();
  const { openQuickView } = useStoreActions();
  const windowRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // The window, not its X: nobody opened this, so nothing in it should look picked.
    windowRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const shown = productIds
    .flatMap((id) => getProduct(id) ?? [])
    .slice(0, PER_SHELF * SHELVES);
  const shelves = Array.from({ length: Math.ceil(shown.length / PER_SHELF) }, (_, i) =>
    shown.slice(i * PER_SHELF, (i + 1) * PER_SHELF),
  );

  return createPortal(
    <div className="fixed inset-0 z-[70] grid place-items-center p-4">
      <div onClick={onClose} className="backdrop-in absolute inset-0 bg-black/55" />
      <section
        ref={windowRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="welcome-back-title"
        className="outline-none relative z-10 flex max-h-[92dvh] w-full max-w-md animate-pop flex-col overflow-y-auto overscroll-contain rounded-3xl border border-line-2 bg-surface px-5 pb-5 pt-7 shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t("aria.close")}
          className="tap absolute end-3 top-3 grid h-10 w-10 place-items-center rounded-xl text-ink-3 transition hover:bg-surface-2 hover:text-ink"
        >
          <X size={18} />
        </button>
        <h2 id="welcome-back-title" className="text-center text-2xl font-black text-ink">
          {t("welcome.title")}
        </h2>
        <p className="mx-auto mt-1.5 max-w-72 text-pretty text-center text-[13px] font-medium leading-relaxed text-ink-2">
          {t("welcome.body")}
        </p>

        <div className="stagger mt-6 space-y-3">
          {shelves.map((products) => (
            <Shelf
              key={products[0].id}
              products={products}
              onOpen={(id) => {
                onClose();
                openQuickView(id);
              }}
            />
          ))}
        </div>

        <Link
          href="/store?sort=newest"
          onClick={onClose}
          className="tap cta mt-5 block rounded-2xl bg-brand py-3.5 text-center text-sm font-bold text-white transition"
        >
          {t("welcome.cta").replace("{n}", String(productIds.length))}
        </Link>
        <button
          type="button"
          onClick={onClose}
          className="tap mt-1.5 rounded-xl py-2.5 text-center text-xs font-bold text-ink-3 transition hover:text-ink"
        >
          {t("welcome.later")}
        </button>
      </section>
    </div>,
    document.body,
  );
}
