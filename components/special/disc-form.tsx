"use client";

import Image from "next/image";
import { useCatalog } from "@/components/providers/store-provider";
import { PickButton, PieceTerms } from "@/components/special/builder-parts";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { ChevronDown, Plus, X } from "@/components/icons";
import { DISC_DEVICES, OTHER_DEVICE } from "@/lib/disc-devices";
import type { DictKey } from "@/lib/i18n";
import { DISC_LIMITS, MAX_COPIES, type PieceSize, type SpecialProduct } from "@/lib/special";

/** A disc medal while it is being written down. */
export interface DiscDraft {
  title: string;
  /** null = not answered yet, "" = "you choose" */
  device: string | null;
  copies: number;
  /** the pictures' ids in useArtworks */
  pictures: string[];
}

export const EMPTY_DISC: DiscDraft = { title: "", device: null, copies: 1, pictures: [] };

/** The question still open, by its field: these two are all an order needs. */
export const missingField = (d: DiscDraft): "title" | "device" | null =>
  !d.title.trim() ? "title" : d.device === null ? "device" : null;

/** The fields' ids, so the button at the foot can lead to the open one. */
export const DISC_FIELD = { title: "disc-title", device: "disc-device" };

const LABEL = "mb-1.5 block text-[13px] font-extrabold text-ink";
const HINT = "text-pretty text-xs font-medium leading-relaxed text-ink-3";
/** No device answered yet; not a value the list can hold. */
const OPEN = "?";

/**
 * Ordering a disc medal: which game, for what device, anything else to say. The
 * shop makes the artwork, so there is nothing to preview, and pictures come last
 * because they only explain.
 */
export function DiscForm({
  product,
  disc,
  note,
  size,
  onChange,
  onNote,
  onSize,
  onFiles,
  onRemovePicture,
  previewOf,
  converting,
}: {
  product: SpecialProduct;
  disc: DiscDraft;
  note: string;
  size: PieceSize;
  onChange: (patch: Partial<DiscDraft>) => void;
  onNote: (note: string) => void;
  onSize: (size: PieceSize) => void;
  onFiles: (files: File[]) => void;
  onRemovePicture: (id: string) => void;
  previewOf: (id: string) => string;
  converting: boolean;
}) {
  const { t } = useCatalog();
  const heading = (group: string) => (group.startsWith("special.") ? t(group as DictKey) : group);

  return (
    <div className="space-y-5">
      <PieceTerms product={product} size={size} onSizeAll={onSize} />

      <div>
        <label htmlFor={DISC_FIELD.title} className={LABEL}>
          {t("special.disc.name")}
        </label>
        <input
          id={DISC_FIELD.title}
          value={disc.title}
          onChange={(e) => onChange({ title: e.target.value })}
          maxLength={DISC_LIMITS.title}
          dir={disc.title ? "auto" : undefined}
          required
          autoComplete="off"
          enterKeyHint="next"
          placeholder="God of War 2"
          aria-describedby="disc-title-hint"
          // 16px, or an iPhone zooms the page in when it is pressed.
          className="dash-input h-12 text-start text-base font-bold placeholder:font-medium"
        />
        <p id="disc-title-hint" className={`mt-1.5 ${HINT}`}>
          {t("special.disc.nameHint")}
        </p>
      </div>

      <div>
        <label htmlFor={DISC_FIELD.device} className={LABEL}>
          {t("special.disc.device")}
        </label>
        <div className="relative">
          {/* The phone's own list: long, in groups, and nothing scrolls it better. */}
          <select
            id={DISC_FIELD.device}
            value={disc.device ?? OPEN}
            onChange={(e) => onChange({ device: e.target.value })}
            required
            className={`dash-input h-12 cursor-pointer appearance-none pe-10 text-base ${
              disc.device === null ? "font-medium text-ink-3" : "font-bold"
            }`}
          >
            <option value={OPEN} disabled hidden>
              {t("special.disc.devicePick")}
            </option>
            <option value="">{t("special.disc.deviceAny")}</option>
            {DISC_DEVICES.map(({ group, devices }) => (
              <optgroup key={group} label={heading(group)}>
                {devices.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={OTHER_DEVICE}>{t("special.disc.deviceOtherHint")}</option>
          </select>
          <ChevronDown size={18} className="pointer-events-none absolute end-3.5 top-1/2 -translate-y-1/2 text-ink-3" />
        </div>
      </div>

      <label className="block">
        <span className={LABEL}>{t("special.note")}</span>
        <textarea
          value={note}
          onChange={(e) => onNote(e.target.value)}
          rows={2}
          maxLength={1000}
          dir={note ? "auto" : undefined}
          placeholder={t("special.disc.notePlaceholder")}
          className="dash-input h-auto resize-none py-2.5 text-base"
        />
      </label>

      <div>
        <p className={LABEL}>{t("special.disc.pictures")}</p>
        <p className={HINT}>{t("special.disc.picturesHint")}</p>
        <ul className="mt-2.5 grid grid-cols-4 gap-2.5 sm:grid-cols-6">
          {disc.pictures.map((id, i) => (
            <li key={id} className="relative aspect-square overflow-hidden rounded-xl border border-line-2 bg-surface-2">
              <Image src={previewOf(id)} alt={`${t("special.disc.picture")} ${i + 1}`} fill sizes="110px" unoptimized className="object-cover" />
              <button
                type="button"
                onClick={() => onRemovePicture(id)}
                aria-label={`${t("cart.remove")}: ${t("special.disc.picture")} ${i + 1}`}
                className="tap absolute end-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white transition hover:bg-red-500"
              >
                <X size={14} />
              </button>
            </li>
          ))}
          {disc.pictures.length < DISC_LIMITS.pictures && (
            <li>
              <PickButton
                onFiles={onFiles}
                disabled={converting}
                label={t("custom.addImages")}
                className="tap grid aspect-square w-full place-items-center rounded-xl border-2 border-dashed border-line text-ink-3 transition hover:border-[var(--c)] hover:text-[var(--c)]"
              >
                {converting ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-line border-t-[var(--c)]" />
                ) : (
                  <Plus size={22} />
                )}
              </PickButton>
            </li>
          )}
        </ul>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-line-2 pt-4">
        <span className="text-[13px] font-extrabold text-ink">{t("product.quantity")}</span>
        <QtyStepper value={disc.copies} min={1} max={MAX_COPIES} onChange={(copies) => onChange({ copies })} />
      </div>
    </div>
  );
}
