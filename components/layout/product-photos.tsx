"use client";

import { useStore } from "@/components/providers/store-provider";
import { ChevronEnd, Search } from "@/components/icons";
import { PhotoStrip } from "@/components/ui/photo-strip";
import { tintedBlurDataUrl } from "@/components/ui/product-media";
import { RetryImage } from "@/components/ui/retry-image";
import type { Product } from "@/lib/products";

/** More dots than this say nothing a number doesn't say better. */
const MAX_DOTS = 7;

/**
 * A product's pictures in its window: swiped with a finger or pulled with the
 * mouse, with an arrow on each side that has another one, and a tap to see one
 * large. Fills a `relative` box.
 */
export function ProductPhotos({
  product,
  name,
  images,
  index,
  onIndex,
  onOpen,
  sizes,
}: {
  product: Product;
  name: string;
  images: readonly string[];
  index: number;
  onIndex: (i: number) => void;
  onOpen: () => void;
  sizes: string;
}) {
  const { t } = useStore();
  const count = images.length;
  const over = (
    <>
      {/* Says the photo opens, ON the photo: a line of grey text under the title
          is the one place nobody looks when they are looking AT a picture. Taps
          go through it. */}
      <span className="absolute bottom-2 end-2 inline-flex items-center gap-1.5 rounded-full bg-ink/90 px-2.5 py-1.5 text-[11px] font-bold text-surface backdrop-blur-[2px] md:bottom-3 md:end-3">
        <Search size={12} />
        {t("product.tapToExpandShort")}
      </span>

      {/* Hidden at the ends, never taken away: a swipe may have begun on one. */}
      {count > 1 && (
        <>
          <PhotoArrow side="start" shown={index > 0} onClick={() => onIndex(index - 1)} label={t("aria.prev")} />
          <PhotoArrow side="end" shown={index < count - 1} onClick={() => onIndex(index + 1)} label={t("aria.next")} />
        </>
      )}

      {count > MAX_DOTS ? (
        <span className="absolute inset-x-0 bottom-2.5 mx-auto w-fit rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-bold tabular-nums text-white md:bottom-3.5">
          {index + 1} / {count}
        </span>
      ) : (
        count > 1 && (
          <div className="pointer-events-auto absolute inset-x-0 bottom-3 mx-auto flex w-fit gap-1.5 rounded-full bg-black/45 px-2 py-1.5 md:bottom-4">
            {images.map((src, i) => (
              <button
                key={`${src}-${i}`}
                type="button"
                onClick={() => onIndex(i)}
                aria-label={`${i + 1}`}
                aria-current={i === index}
                className={`tap h-1.5 rounded-full transition-all ${i === index ? "w-4 bg-white" : "w-1.5 bg-white/55 hover:bg-white/80"}`}
              />
            ))}
          </div>
        )
      )}
    </>
  );
  return (
    <PhotoStrip images={images} index={index} onIndex={onIndex} label={name} over={over}>
      {(src, _, current) => (
        <button
          type="button"
          onClick={onOpen}
          aria-label={name}
          tabIndex={current ? undefined : -1}
          className="absolute inset-0 cursor-zoom-in"
        >
          <RetryImage
            src={src}
            alt={name}
            fill
            sizes={sizes}
            // Eager, but no preload hint: this only renders once the window is
            // already open, so a hint injected at that moment races the <img>
            // beside it and Chrome reports it unused. (`priority` is also
            // deprecated in Next 16.)
            loading="eager"
            placeholder="blur"
            blurDataURL={tintedBlurDataUrl(product.color)}
            className="animate-fade-through object-contain"
            fallback={<span className="grid h-full w-full place-items-center text-6xl md:text-[120px]">{product.emoji}</span>}
          />
        </button>
      )}
    </PhotoStrip>
  );
}

/** Always there, never only under a mouse, and big enough for a thumb. */
function PhotoArrow({
  side,
  shown,
  onClick,
  label,
}: {
  side: "start" | "end";
  shown: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`tap pointer-events-auto absolute top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/70 ${
        side === "start" ? "start-2" : "end-2"
      } ${shown ? "" : "invisible"}`}
    >
      {/* The icon points left as it is: outwards at the end of an Arabic row, and
          at the start of an English one. */}
      <ChevronEnd size={18} className={side === "start" ? "rtl:rotate-180" : "ltr:rotate-180"} />
    </button>
  );
}
