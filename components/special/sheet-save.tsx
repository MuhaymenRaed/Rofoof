"use client";

import { useRef, useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { Download } from "@/components/icons";
import type { DictKey } from "@/lib/i18n";
import { savePicture } from "@/lib/save-picture";
import { sheetPng, type SheetArt } from "@/lib/sheet-png";

/** "ready": drawn, and waiting for the fresh tap an iPhone wants before it saves. */
type State = "idle" | "busy" | "ready" | "failed";
const LABEL = {
  idle: "special.png",
  busy: "special.pngBusy",
  ready: "special.pngReady",
  failed: "special.pngFailed",
} as const satisfies Record<State, DictKey>;

/** Saves a sticker sheet as a PNG, the paper as it is on screen. */
export function SheetSave({
  sheet,
  name,
  print = false,
  className,
}: {
  sheet: SheetArt;
  /** the file's name, without its ending; ASCII */
  name: string;
  /** large enough for the printer, for whoever makes it */
  print?: boolean;
  className: string;
}) {
  const { t, dir } = useCatalog();
  const [state, setState] = useState<State>("idle");
  const drawn = useRef<Blob | null>(null);

  async function save() {
    setState("busy");
    try {
      drawn.current ??= await sheetPng(sheet, {
        use: print ? "print" : "keep",
        brand: t("brand.name"),
        title: t("special.sheetHeader"),
        rtl: dir === "rtl",
      });
      const saved = await savePicture(drawn.current, `${name}.png`);
      if (saved) drawn.current = null;
      setState(saved ? "idle" : "ready");
    } catch {
      setState("failed");
    }
  }

  return (
    <button type="button" onClick={save} disabled={state === "busy"} aria-busy={state === "busy"} className={className}>
      <Download size={14} />
      <span aria-live="polite">{t(LABEL[state])}</span>
    </button>
  );
}
