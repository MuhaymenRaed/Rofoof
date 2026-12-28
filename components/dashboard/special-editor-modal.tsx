"use client";

import { useState, useTransition } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { AudioField, NO_TRACK, type Track } from "@/components/dashboard/audio-field";
import { DeleteQuestion } from "@/components/dashboard/delete-question";
import { EditorDialog, Field } from "@/components/dashboard/editor-dialog";
import { PictureSlot } from "@/components/dashboard/picture-slot";
import { SpecialCard } from "@/components/special/special-card";
import { CUSTOM_TYPE_ICON, Check, Sound, Trash } from "@/components/icons";
import { saveSpecialProductAction } from "@/lib/actions/special";
import { toAsciiDigits } from "@/lib/contact";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { formatPrice } from "@/lib/format";
import {
  hasTwoSizes,
  KIND_KEY,
  SHEET,
  sheetPrice,
  sheetSizes,
  SPECIAL_KINDS,
  type PieceSize,
  type SizeChoice,
  type SpecialKind,
  type SpecialProduct,
} from "@/lib/special";
import type { DictKey } from "@/lib/i18n";

const digits = (v: string) => toAsciiDigits(v).replace(/\D/g, "").slice(0, 8);
const toPrice = (v: string) => (v === "" ? null : Number(v));

/** What a price is for, in the admin's words. */
function priceLabel(kind: SpecialKind, two: boolean, size: PieceSize): DictKey {
  if (kind === "sticker") return size === "large" ? "dash.special.priceLarge" : "dash.special.priceSmall";
  if (two) return size === "large" ? "dash.special.priceBig" : "dash.special.priceLittle";
  return kind === "poster" ? "dash.special.priceImage" : "dash.special.pricePiece";
}

/** One amount of money: digits only, whichever keyboard they come from. */
function PriceField({
  label,
  hint,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  return (
    <Field label={label} hint={hint}>
      <input
        value={value}
        onChange={(e) => onChange(digits(e.target.value))}
        inputMode="numeric"
        dir="ltr"
        placeholder={placeholder}
        className="dash-input text-start font-bold"
      />
    </Field>
  );
}

/** A choice between two things, each with a line saying what it means. */
function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; title: string; hint?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-2 gap-2">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.id)}
            className={`tap rounded-2xl border-2 px-3.5 py-2.5 text-start transition ${
              on ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_10%,var(--surface))]" : "border-line-2 bg-surface hover:border-[var(--c)]"
            }`}
          >
            <span className={`flex items-center justify-between gap-2 text-[13px] font-extrabold ${on ? "text-[var(--c)]" : "text-ink"}`}>
              {o.title}
              {on && <Check size={14} className="shrink-0" />}
            </span>
            {o.hint && <span className="mt-0.5 block text-[11px] leading-snug text-ink-3">{o.hint}</span>}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Create or edit one special product: what it is, the sizes it comes in, what
 * each costs, the picture on its card and the music in its window. Opens from
 * the /special page and from the dashboard; the card beside the form is the
 * customer's own card, so what is being made is on screen while it is written.
 */
export function SpecialEditorModal({
  product,
  onClose,
  onSaved,
  onDelete,
}: {
  /** null = a new product */
  product: SpecialProduct | null;
  onClose: () => void;
  onSaved: (saved: SpecialProduct) => void;
  /** the admin said yes to deleting it */
  onDelete: (p: SpecialProduct) => void;
}) {
  const { t, lang } = useCatalog();
  const [kind, setKind] = useState<SpecialKind>(product?.kind ?? "sticker");
  /** null until the admin picks: then it is whatever suits the kind */
  const [picked, setPicked] = useState<SizeChoice | null>(product?.sizes || null);
  const [nameAr, setNameAr] = useState(product?.nameAr ?? "");
  const [nameEn, setNameEn] = useState(product?.nameEn ?? "");
  const [descriptionAr, setDescriptionAr] = useState(product?.descriptionAr ?? "");
  const [descriptionEn, setDescriptionEn] = useState(product?.descriptionEn ?? "");
  const [samples, setSamples] = useState<string[]>(product?.samples ?? []);
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [priceSmall, setPriceSmall] = useState(product?.priceSmall != null ? String(product.priceSmall) : "");
  const [perSticker, setPerSticker] = useState(product?.pricePerSticker ? String(product.pricePerSticker) : "");
  const [waterproof, setWaterproof] = useState(product?.waterproofExtra != null ? String(product.waterproofExtra) : "");
  const [music, setMusic] = useState<Track>(
    product?.musicUrl ? { url: product.musicUrl, title: product.musicTitle, volume: product.musicVolume } : NO_TRACK,
  );
  const [active, setActive] = useState(product?.active ?? true);

  const [touched, setTouched] = useState(false);
  /** files on their way up, by which part they are for */
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const busyWith = (part: string) => (b: boolean) => setBusy((prev) => ({ ...prev, [part]: b }));
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<DictKey | null>(null);
  const [pending, startTransition] = useTransition();

  /** Every field goes through this, so leaving with changes can ask first. */
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    setTouched(true);
    setError(null);
    set(v);
  };

  const sizes: SizeChoice = picked ?? (hasTwoSizes({ kind, sizes: "" }) ? "both" : "large");
  const two = sizes === "both";
  const offered = kind === "sticker" ? sheetSizes({ kind, sizes }) : two ? (["large", "small"] as const) : (["large"] as const);
  // Every price the customer can be charged, as it will be saved.
  const pricing = {
    kind,
    sizes,
    // Sold on the small sheet only, that sheet's price is the price.
    price: toPrice(offered[0] === "small" ? priceSmall || price : price) ?? 0,
    priceSmall: two ? toPrice(priceSmall) : null,
    pricePerSticker: kind === "sticker" ? (toPrice(perSticker) ?? 0) : 0,
    waterproofExtra: toPrice(waterproof),
  };

  function save() {
    if (!nameAr.trim()) return setError("dash.special.needName");
    if (!pricing.price && !pricing.pricePerSticker) return setError("dash.special.needPrice");
    setError(null);
    startTransition(async () => {
      const res = await saveSpecialProductAction({
        id: product?.id,
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim(),
        descriptionAr: descriptionAr.trim(),
        descriptionEn: descriptionEn.trim(),
        samples,
        ...pricing,
        musicUrl: music.url,
        musicTitle: music.title.trim(),
        musicVolume: music.volume,
        active,
      }).catch(() => ({ ok: false, error: "network" }) as const);
      if (!res.ok) {
        setError(res.error === "migration_missing" ? "dash.migrationSpecial" : "dash.saveFailed");
        return;
      }
      onSaved(res.product);
    });
  }

  const preview: SpecialProduct = {
    id: product?.id ?? "preview",
    nameAr: nameAr || t(KIND_KEY[kind]),
    nameEn: nameEn || nameAr || t(KIND_KEY[kind]),
    descriptionAr,
    descriptionEn: descriptionEn || descriptionAr,
    samples,
    categoryCodes: [],
    ...pricing,
    musicUrl: "",
    musicTitle: "",
    musicVolume: music.volume,
    active,
    order: 0,
    createdAt: "",
  };
  const legend = "mb-2 block text-xs font-bold text-ink-2";

  return (
    <EditorDialog
      title={t(product ? "dash.special.edit" : "dash.special.new")}
      dirty={touched}
      saving={pending}
      uploading={Object.values(busy).some(Boolean)}
      error={error && t(error)}
      saveLabel={t("dash.special.save")}
      accent={CUSTOM_ORDER_COLOR}
      onSave={save}
      onClose={onClose}
    >
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_12.5rem]">
        <div className="space-y-5">
          {/* Kind: which order window the card opens */}
          <fieldset disabled={!!product}>
            <legend className={legend}>{t("dash.special.kind")}</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {SPECIAL_KINDS.map((k) => {
                const Icon = CUSTOM_TYPE_ICON[k];
                const on = k === kind;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => change(setKind)(k)}
                    className={`tap flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-center text-[11px] font-bold leading-tight transition disabled:cursor-not-allowed ${
                      on
                        ? "border-[var(--c)] bg-[var(--c)] text-white"
                        : "border-line bg-surface text-ink-2 hover:border-[var(--c)] disabled:opacity-40 disabled:hover:border-line"
                    }`}
                  >
                    <Icon size={20} />
                    {t(KIND_KEY[k])}
                  </button>
                );
              })}
            </div>
            {product && <p className="mt-1.5 text-[11px] text-ink-3">{t("dash.special.kindLocked")}</p>}
          </fieldset>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("dash.special.nameAr")}>
              <input value={nameAr} onChange={(e) => change(setNameAr)(e.target.value)} maxLength={120} dir="rtl" className="dash-input" />
            </Field>
            <Field label={t("dash.special.nameEn")}>
              <input value={nameEn} onChange={(e) => change(setNameEn)(e.target.value)} maxLength={120} dir="ltr" className="dash-input" />
            </Field>
          </div>

          <section className="space-y-4 rounded-2xl border border-line-2 bg-surface-2/40 p-4">
            <div>
              <span className={legend}>{t("dash.special.sizes")}</span>
              <Choice<"both" | "one">
                label={t("dash.special.sizes")}
                value={two ? "both" : "one"}
                onChange={(v) => change(setPicked)(v === "both" ? "both" : "large")}
                options={[
                  { id: "both", title: t("dash.special.sizesBoth"), hint: t("dash.special.sizesBothHint") },
                  { id: "one", title: t("dash.special.sizesOne"), hint: t("dash.special.sizesOneHint") },
                ]}
              />
            </div>
            {kind === "sticker" && !two && (
              <div>
                <span className={legend}>{t("dash.special.whichSheet")}</span>
                <Choice<PieceSize>
                  label={t("dash.special.whichSheet")}
                  value={offered[0]}
                  onChange={change(setPicked)}
                  options={(["large", "small"] as const).map((s) => ({
                    id: s,
                    title: t(SHEET[s].labelKey),
                    hint: `${SHEET[s].capacity} ${t("special.unit.stickers")}`,
                  }))}
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {offered.map((s) => (
                <PriceField
                  key={s}
                  label={t(priceLabel(kind, two, s))}
                  value={s === "large" ? price : priceSmall}
                  placeholder={s === "small" ? price : undefined}
                  onChange={change(s === "large" ? setPrice : setPriceSmall)}
                />
              ))}
              {kind === "sticker" && (
                <PriceField
                  label={t("dash.special.perSticker")}
                  hint={t("dash.special.perStickerHint")}
                  value={perSticker}
                  placeholder="0"
                  onChange={change(setPerSticker)}
                />
              )}
              <PriceField
                label={t("dash.special.waterproof")}
                hint={t("dash.special.waterproofHint")}
                value={waterproof}
                onChange={change(setWaterproof)}
              />
            </div>
            {/* What a price per sticker comes to, before anyone is charged it. */}
            {pricing.pricePerSticker > 0 && (
              <div className="border-t border-line-2 pt-3">
                <p className="text-[11px] font-bold text-ink-3">{t("dash.special.example")}</p>
                <dl className="mt-1.5 space-y-1 text-[13px] font-semibold text-ink-2">
                  {offered.map((size) => (
                    <div key={size} className="flex items-baseline justify-between gap-3">
                      <dt>
                        {t("dash.special.exampleSheet")
                          .replace("{sheet}", t(SHEET[size].labelKey))
                          .replace("{n}", String(SHEET[size].capacity))}
                      </dt>
                      <dd className="font-extrabold tabular-nums text-ink">
                        {formatPrice(sheetPrice(pricing, size, false, SHEET[size].capacity), lang)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </section>

          <PictureSlot
            title={t("dash.special.picture")}
            hint={t("dash.special.pictureHint")}
            url={samples[0] ?? ""}
            shape="h-24 w-24"
            folder="special"
            onChange={(url) => change(setSamples)(url ? [url] : [])}
            onBusy={busyWith("picture")}
          />

          <div className="rounded-2xl border border-line-2 bg-surface-2/40 p-4">
            <p className="flex items-center gap-2 text-[13px] font-extrabold text-ink">
              <Sound size={16} className="text-[var(--c)]" />
              {t("dash.product.music")}
            </p>
            <p className="mb-3 mt-0.5 text-[11px] leading-snug text-ink-3">{t("dash.product.musicHint")}</p>
            <AudioField
              track={music}
              onTrack={(url) => change(setMusic)(url ? { ...music, url } : NO_TRACK)}
              onTitle={(title) => change(setMusic)({ ...music, title })}
              onVolume={(volume) => change(setMusic)({ ...music, volume })}
              onBusy={busyWith("music")}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("dash.special.descAr")}>
              <textarea
                value={descriptionAr}
                onChange={(e) => change(setDescriptionAr)(e.target.value)}
                maxLength={2000}
                rows={3}
                dir="rtl"
                className="dash-input h-auto resize-none py-2.5 leading-relaxed"
              />
            </Field>
            <Field label={t("dash.special.descEn")}>
              <textarea
                value={descriptionEn}
                onChange={(e) => change(setDescriptionEn)(e.target.value)}
                maxLength={2000}
                rows={3}
                dir="ltr"
                className="dash-input h-auto resize-none py-2.5 leading-relaxed"
              />
            </Field>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line-2 bg-surface-2/40 p-4">
            <span className="text-[13px] font-semibold text-ink">{t("dash.special.active")}</span>
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => change(setActive)(e.target.checked)}
              className="h-5 w-5 shrink-0"
            />
          </label>

          {product &&
            (asking ? (
              <DeleteQuestion
                question={t("dash.special.deleteAsk").replace("{name}", lang === "ar" ? product.nameAr : product.nameEn || product.nameAr)}
                onYes={() => onDelete(product)}
                onNo={() => setAsking(false)}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/40 bg-red-500/8 p-4"
              />
            ) : (
              <button
                type="button"
                onClick={() => setAsking(true)}
                className="tap inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-xs font-bold text-ink-2 transition hover:border-red-500/60 hover:text-red-500"
              >
                <Trash size={14} />
                {t("dash.special.deleteThis")}
              </button>
            ))}
        </div>

        {/* The customer's card, live. `inert`: it is a picture here, not a
            second way to open anything. */}
        <div className="hidden md:block" inert>
          <div className="sticky top-0">
            <SpecialCard product={preview} onOpen={() => {}} />
          </div>
        </div>
      </div>
    </EditorDialog>
  );
}
