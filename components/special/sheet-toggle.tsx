"use client";

import { useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import type { OrderItemSpec } from "@/lib/special";
import { SheetPreview } from "./pieces";

/**
 * One sticker sheet of a placed order, drawn the way the customer saw it before
 * ordering: on their order card, and on the board for whoever prints it.
 * Closed until asked for, since ten sheets are up to three hundred pictures.
 */
export function SheetToggle({ spec }: { spec: OrderItemSpec }) {
  const { t } = useCatalog();
  const [open, setOpen] = useState(false);
  if (spec.kind !== "sticker" || !spec.size || spec.designs.length === 0) return null;

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="tap rounded-lg px-2.5 py-1 text-[11px] font-bold transition hover:opacity-80"
        style={{
          color: CUSTOM_ORDER_COLOR,
          background: `color-mix(in srgb, ${CUSTOM_ORDER_COLOR} 10%, transparent)`,
        }}
      >
        {t(open ? "special.hideSheet" : "special.viewSheet")}
      </button>
      {open && (
        <div className="mx-auto mt-3 w-full max-w-[17rem] pb-2">
          <SheetPreview
            size={spec.size}
            designs={spec.designs.map((d) => ({ src: d.url, copies: d.copies }))}
            remote
          />
        </div>
      )}
    </div>
  );
}
