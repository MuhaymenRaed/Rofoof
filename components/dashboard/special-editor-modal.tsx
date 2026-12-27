"use client";

import { useState, useTransition } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { EditorDialog, Field } from "@/components/dashboard/editor-dialog";
import { MediaGrid } from "@/components/dashboard/media-grid";
import { SpecialCard } from "@/components/special/special-card";
import { CategoryIcon } from "@/components/ui/category-icon";
import { CUSTOM_TYPE_ICON, Check } from "@/components/icons";
import { saveSpecialProductAction } from "@/lib/actions/special";
import { toAsciiDigits } from "@/lib/contact";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { KIND_KEY, SPECIAL_KINDS, type SpecialKind, type SpecialProduct } from "@/lib/special";
import { uploadDisplayImage } from "@/lib/upload-image";
import type { DictKey } from "@/lib/i18n";

const MAX_SAMPLES = 12;

/** The price field's name follows what the price is for. */
const PRICE_KEY: Record<SpecialKind, DictKey> = {
  sticker: "dash.special.priceLarge",
  brooch: "dash.special.pricePiece",
  medal: "dash.special.pricePiece",
  poster: "dash.special.priceImage",
};

const digits = (v: string) => toAsciiDigits(v).replace(/\D/g, "").slice(0, 8);
const toPrice = (v: string) => (v === "" ? null : Number(v));

const uploadSample = (file: File) => uploadDisplayImage(file, "special");

/**
 * Create or edit one special product. Opens from the /special page and from the
 * dashboard; the card beside the form is the customer's own card, so what is
 * being made is on screen while it is being written.
 */
export function SpecialEditorModal({
  product,
  onClose,
  onSaved,
}: {
  /** null = a new product */
  product: SpecialProduct | null;
  onClose: () => void;
  onSaved: (saved: SpecialProduct) => void;
}) {
  const { t, lang, categories } = useCatalog();
  // Stickers, posters and the rest are this product's type, chosen above.
  const themes = categories.filter((c) => c.group === "theme");
  const [kind, setKind] = useState<SpecialKind>(product?.kind ?? "sticker");
  const [nameAr, setNameAr] = useState(product?.nameAr ?? "");
  const [nameEn, setNameEn] = useState(product?.nameEn ?? "");
  const [descriptionAr, setDescriptionAr] = useState(product?.descriptionAr ?? "");
  const [descriptionEn, setDescriptionEn] = useState(product?.descriptionEn ?? "");
  const [samples, setSamples] = useState<string[]>(product?.samples ?? []);
  const [codes, setCodes] = useState<string[]>(product?.categoryCodes ?? []);
  const [price, setPrice] = useState(product ? String(product.price) : "");
  const [priceSmall, setPriceSmall] = useState(product?.priceSmall != null ? String(product.priceSmall) : "");
  const [waterproof, setWaterproof] = useState(product?.waterproofExtra != null ? String(product.waterproofExtra) : "");
  const [active, setActive] = useState(product?.active ?? true);

  const [touched, setTouched] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<DictKey | null>(null);
  const [pending, startTransition] = useTransition();

  /** Every field goes through this, so leaving with changes can ask first. */
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    setTouched(true);
    setError(null);
    set(v);
  };

  function save() {
    if (!nameAr.trim()) return setError("dash.special.needName");
    if (!toPrice(price)) return setError("dash.special.needPrice");
    setError(null);
    startTransition(async () => {
      const res = await saveSpecialProductAction({
        id: product?.id,
        kind,
        nameAr: nameAr.trim(),
        nameEn: nameEn.trim(),
        descriptionAr: descriptionAr.trim(),
        descriptionEn: descriptionEn.trim(),
        samples,
        categoryCodes: codes,
        price: toPrice(price)!,
        priceSmall: kind === "sticker" ? toPrice(priceSmall) : null,
        waterproofExtra: toPrice(waterproof),
        active,
      });
      if (!res.ok) {
        setError(res.error === "migration_missing" ? "dash.migrationSpecial" : "dash.saveFailed");
        return;
      }
      onSaved(res.product);
    });
  }

  const preview: SpecialProduct = {
    id: product?.id ?? "preview",
    kind,
    nameAr: nameAr || t(KIND_KEY[kind]),
    nameEn: nameEn || nameAr || t(KIND_KEY[kind]),
    descriptionAr,
    descriptionEn: descriptionEn || descriptionAr,
    samples,
    categoryCodes: codes,
    price: toPrice(price) ?? 0,
    priceSmall: kind === "sticker" ? toPrice(priceSmall) : null,
    waterproofExtra: toPrice(waterproof),
    active,
    order: 0,
    createdAt: "",
  };

  return (
    <EditorDialog
      title={t(product ? "dash.special.edit" : "dash.special.new")}
      dirty={touched}
      saving={pending}
      uploading={uploading}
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
            <legend className="mb-2 text-xs font-bold text-ink-2">{t("dash.special.kind")}</legend>
            <div className="grid grid-cols-4 gap-2">
              {SPECIAL_KINDS.map((k) => {
                const Icon = CUSTOM_TYPE_ICON[k];
                const on = k === kind;
                return (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={on}
                    onClick={() => change(setKind)(k)}
                    className={`tap flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-3 text-[11px] font-bold transition disabled:cursor-not-allowed ${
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
            <Field label={t("dash.special.descAr")}>
              <textarea
                value={descriptionAr}
                onChange={(e) => change(setDescriptionAr)(e.target.value)}
                maxLength={2000}
                rows={4}
                dir="rtl"
                className="dash-input h-auto resize-none py-2.5 leading-relaxed"
              />
            </Field>
            <Field label={t("dash.special.descEn")}>
              <textarea
                value={descriptionEn}
                onChange={(e) => change(setDescriptionEn)(e.target.value)}
                maxLength={2000}
                rows={4}
                dir="ltr"
                className="dash-input h-auto resize-none py-2.5 leading-relaxed"
              />
            </Field>
          </div>

          <div>
            <p className="text-xs font-bold text-ink-2">{t("dash.special.samples")}</p>
            <p className="mb-2 mt-0.5 text-[11px] text-ink-3">{t("dash.special.samplesHint")}</p>
            <MediaGrid
              urls={samples}
              onChange={(update) => {
                setTouched(true);
                setSamples(update);
              }}
              upload={uploadSample}
              max={MAX_SAMPLES}
              cover
              onBusy={setUploading}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t(PRICE_KEY[kind])}>
              <input value={price} onChange={(e) => change(setPrice)(digits(e.target.value))} inputMode="numeric" dir="ltr" className="dash-input text-start font-bold" />
            </Field>
            {kind === "sticker" && (
              <Field label={t("dash.special.priceSmall")}>
                <input
                  value={priceSmall}
                  onChange={(e) => change(setPriceSmall)(digits(e.target.value))}
                  inputMode="numeric"
                  dir="ltr"
                  placeholder={price}
                  className="dash-input text-start font-bold"
                />
              </Field>
            )}
            <Field label={t("dash.special.waterproof")} hint={t("dash.special.waterproofHint")}>
              <input
                value={waterproof}
                onChange={(e) => change(setWaterproof)(digits(e.target.value))}
                inputMode="numeric"
                dir="ltr"
                className="dash-input text-start font-bold"
              />
            </Field>
          </div>

          {themes.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold text-ink-2">{t("dash.special.themes")}</p>
              <div className="flex flex-wrap gap-2">
                {themes.map((c) => {
                  const on = codes.includes(c.code);
                  return (
                    <button
                      key={c.code}
                      type="button"
                      aria-pressed={on}
                      onClick={() => change(setCodes)(on ? codes.filter((x) => x !== c.code) : [...codes, c.code])}
                      className={`tap inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition ${
                        on ? "border-accent-2 bg-accent-2 text-accent-2-ink" : "border-line text-ink-2 hover:border-accent-2"
                      }`}
                    >
                      <CategoryIcon name={c.icon} size={13} />
                      {lang === "ar" ? c.nameAr : c.nameEn}
                      {on && <Check size={12} />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line-2 bg-surface-2/40 p-3">
            <span className="text-[13px] font-semibold text-ink">{t("dash.special.active")}</span>
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => change(setActive)(e.target.checked)}
              className="h-5 w-5 shrink-0"
            />
          </label>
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
