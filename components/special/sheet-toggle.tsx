"use client";

import { useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import type { OrderItemSpec } from "@/lib/special";
import { SheetPreview } from "./pieces";
import { SheetSave } from "./sheet-save";

type CSSVars = React.CSSProperties & Record<string, string>;

const PILL =
  "tap inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[color-mix(in_srgb,var(--c)_10%,transparent)] px-3 text-[11px] font-bold text-[var(--c)] transition hover:opacity-80 disabled:opacity-60";

/**
 * One sticker sheet of a placed order, drawn the way the customer saw it before
 * ordering: on their order card, and on the board for whoever prints it. To look
 * at, closed until asked for, since ten sheets are up to three hundred pictures;
 * and to save as one picture.
 */
export function SheetToggle({
  spec,
  name,
  print = false,
}: {
  spec: OrderItemSpec;
  /** what to call the saved picture; ASCII */
  name: string;
  /** saved large enough for the printer */
  print?: boolean;
}) {
  const { t } = useCatalog();
  const [open, setOpen] = useState(false);
  if (spec.kind !== "sticker" || !spec.size || spec.designs.length === 0) return null;
  const designs = spec.designs.map((d) => ({ src: d.url, copies: d.copies }));

  return (
    <div style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars} className="mt-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={PILL}>
          {t(open ? "special.hideSheet" : "special.viewSheet")}
        </button>
        <SheetSave sheet={{ size: spec.size, designs }} name={name} print={print} className={PILL} />
      </div>
      {open && (
        <div className="mx-auto mt-3 w-full max-w-[17rem] pb-2">
          <SheetPreview size={spec.size} designs={designs} remote />
        </div>
      )}
    </div>
  );
}
