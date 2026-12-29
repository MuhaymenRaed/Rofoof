"use client";

import { useCatalog } from "@/components/providers/store-provider";
import { AddArea, AddTile, SizeToggle } from "@/components/special/builder-parts";
import { SheetPreview, SheetThumb } from "@/components/special/pieces";
import { SheetSave } from "@/components/special/sheet-save";
import { QtyStepper } from "@/components/ui/qty-stepper";
import { Copy, Eye, Plus, Trash, X } from "@/components/icons";
import { formatPrice } from "@/lib/format";
import {
  addToSheet,
  fillSheet,
  hasTwoSizes,
  MAX_COPIES,
  MAX_SHEETS,
  SHEET,
  sheetIssue,
  sheetPrice,
  sumCopies,
  type PieceSize,
  type SpecialProduct,
} from "@/lib/special";

/** One picture and how many of it. */
export interface Placed {
  art: string;
  copies: number;
}
export interface Sheet {
  id: string;
  size: PieceSize;
  designs: Placed[];
}

export const newSheet = (size: PieceSize): Sheet => ({ id: crypto.randomUUID(), size, designs: [] });

/**
 * Put designs on a sheet, and on new sheets of the same size right after it
 * once it has no place left: each design needs at least one. Fifty pictures
 * become two large sheets without the customer doing the sums.
 */
export function placeOnSheets(sheets: Sheet[], at: number, added: Placed[]): Sheet[] {
  const sheet = sheets[at];
  const { capacity } = SHEET[sheet.size];
  const room = capacity - sheet.designs.length;
  const filled = { ...sheet, designs: addToSheet(sheet.designs, added.slice(0, room), sheet.size) };
  const more: Sheet[] = [];
  for (let i = room; i < added.length && sheets.length + more.length < MAX_SHEETS; i += capacity) {
    more.push({ ...newSheet(sheet.size), designs: added.slice(i, i + capacity) });
  }
  return [...sheets.slice(0, at), filled, ...more, ...sheets.slice(at + 1)];
}

/** A sheet that isn't finished yet is not a mistake; one that overflows is. */
const ISSUE_TEXT = { under: "text-amber-700 dark:text-amber-400", over: "text-red-500" };

/**
 * Sticker sheets, in the order a customer thinks: which sheet, which pictures,
 * how many of each. The sheet itself is drawn small beside its count (tap it to
 * see it large) and stands beside the controls where there is room.
 */
export function SheetBuilder({
  product,
  waterproof,
  sheets,
  active,
  countRef,
  onActive,
  onChange,
  onFiles,
  onZoom,
  previewOf,
  converting,
}: {
  product: SpecialProduct;
  waterproof: boolean;
  sheets: Sheet[];
  active: number;
  /** where the sheet's count is, for the window to scroll to */
  countRef: React.RefObject<HTMLDivElement | null>;
  onActive: (i: number) => void;
  onChange: (next: Sheet[]) => void;
  onFiles: (files: File[]) => void;
  /** show the sheet large */
  onZoom: () => void;
  previewOf: (id: string) => string;
  converting: boolean;
}) {
  const { t, lang } = useCatalog();
  const sheet = sheets[active];
  const { capacity, min } = SHEET[sheet.size];
  const count = sumCopies(sheet.designs);
  const empty = sheet.designs.length === 0;
  const issue = empty ? null : sheetIssue(sheet.size, count);
  /** What this sheet would hold at a size, which its price may depend on: an
   *  empty one is priced as if it were full. */
  const countAt = (size: PieceSize) => Math.min(count || Infinity, SHEET[size].capacity);
  const priceAt = (size: PieceSize) => formatPrice(sheetPrice(product, size, waterproof, countAt(size)), lang);
  const holds = (size: PieceSize) =>
    t("special.holds").replace("{n}", String(SHEET[size].capacity)).replace("{m}", String(SHEET[size].min));

  const setDesigns = (designs: Placed[]) => onChange(sheets.map((s, i) => (i === active ? { ...s, designs } : s)));

  function setSize(size: PieceSize) {
    if (size === sheet.size) return;
    const { capacity: room } = SHEET[size];
    const stay = sheet.designs.slice(0, room);
    const resized: Sheet = {
      ...sheet,
      size,
      // Too many for the smaller sheet: share its places out rather than leave
      // the customer to count them off.
      designs: sumCopies(stay) > room ? fillSheet(stay, size) : stay,
    };
    const next = sheets.map((s, i) => (i === active ? resized : s));
    // Pictures with no place on it go on to a sheet of their own, never away.
    onChange(placeOnSheets(next, active, sheet.designs.slice(room).map((d) => ({ ...d, copies: 1 }))));
  }

  function addSheet(copyOf?: Sheet) {
    if (sheets.length >= MAX_SHEETS) return;
    onChange([...sheets, { ...newSheet(sheet.size), designs: copyOf ? copyOf.designs.map((d) => ({ ...d })) : [] }]);
    onActive(sheets.length);
  }
  function removeSheet() {
    onChange(sheets.filter((_, j) => j !== active));
    onActive(Math.max(0, active - 1));
  }

  const stickers = sheet.designs.map((d) => ({ src: previewOf(d.art), copies: d.copies }));
  const preview = <SheetPreview key={sheet.id} size={sheet.size} designs={stickers} />;
  const action =
    "tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2.5 text-xs font-bold text-ink-2 transition disabled:opacity-60";

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start lg:gap-7">
      <div className="space-y-4">
        {hasTwoSizes(product) ? (
          <SizeToggle<PieceSize>
            label={t("special.size")}
            value={sheet.size}
            onChange={setSize}
            options={(["large", "small"] as const).map((s) => ({
              id: s,
              label: t(SHEET[s].labelKey),
              price: priceAt(s),
              note: holds(s),
            }))}
          />
        ) : (
          <p className="flex flex-wrap items-baseline gap-x-2 text-[13px] font-bold text-ink-2">
            {t(SHEET[sheet.size].labelKey)}
            <b className="text-[15px] font-black tabular-nums text-[var(--c)]">{priceAt(sheet.size)}</b>
            <span className="text-[11px] font-medium text-ink-3">{holds(sheet.size)}</span>
          </p>
        )}

        {sheets.length > 1 && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0">
            {sheets.map((s, i) => {
              const n = sumCopies(s.designs);
              const bad = s.designs.length > 0 ? sheetIssue(s.size, n) : null;
              const on = i === active;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onActive(i)}
                  aria-pressed={on}
                  className={`tap flex shrink-0 items-center gap-2 rounded-xl border-2 p-1.5 pe-3 text-start transition ${
                    on ? "border-[var(--c)] bg-[color-mix(in_srgb,var(--c)_10%,var(--surface))]" : "border-line-2 bg-surface hover:border-[var(--c)]"
                  }`}
                >
                  <span className="w-7">
                    <SheetThumb designs={s.designs.slice(0, 4).map((d) => previewOf(d.art))} />
                  </span>
                  <span>
                    <span className={`block text-xs font-extrabold ${on ? "text-[var(--c)]" : "text-ink"}`}>
                      {t("special.sheet")} {i + 1}
                    </span>
                    <span className={`block text-[11px] font-bold tabular-nums ${bad ? ISSUE_TEXT[bad] : "text-ink-3"}`}>
                      {n}/{SHEET[s.size].capacity}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {empty ? (
          <AddArea hint={t("special.hint.sheet")} onFiles={onFiles} converting={converting} />
        ) : (
          <>
            {/* How full this sheet is, and what it looks like so far */}
            <div ref={countRef} className="flex items-center gap-3.5 rounded-2xl border border-line-2 bg-surface-2/40 p-3">
              <button type="button" onClick={onZoom} aria-label={t("special.zoom")} className="tap relative w-[4.25rem] shrink-0 lg:hidden">
                {preview}
                <span className="absolute -bottom-1.5 -end-1.5 grid h-7 w-7 place-items-center rounded-full border border-line-2 bg-surface text-[var(--c)] shadow-sm">
                  <Eye size={14} />
                </span>
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex min-h-9 items-center justify-between gap-2">
                  <p className="text-sm font-black tabular-nums text-ink">
                    {t("special.count").replace("{n}", String(count)).replace("{cap}", String(capacity))}
                  </p>
                  {count !== capacity && (
                    <button
                      type="button"
                      onClick={() => setDesigns(fillSheet(sheet.designs, sheet.size))}
                      className="tap shrink-0 rounded-xl bg-[var(--c)] px-3.5 py-2 text-xs font-extrabold text-white transition hover:opacity-90"
                    >
                      {t("special.fill")}
                    </button>
                  )}
                </div>
                <div aria-hidden="true" className="relative mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
                  <span
                    className={`absolute inset-0 origin-[left] rounded-full transition-transform duration-300 rtl:origin-[right] ${issue === "over" ? "bg-red-500" : "bg-[var(--c)]"}`}
                    style={{ transform: `scaleX(${Math.min(1, count / capacity)})` }}
                  />
                  {/* The minimum, marked on the track */}
                  <span className="absolute inset-y-0 w-0.5 bg-ink/40" style={{ insetInlineStart: `${(min / capacity) * 100}%` }} />
                </div>
                {issue && (
                  <p className={`mt-1.5 text-[11px] font-bold leading-snug ${ISSUE_TEXT[issue]}`}>
                    {issue === "under"
                      ? t("special.under").replace("{n}", String(min - count))
                      : t("special.over").replace("{cap}", String(capacity)).replace("{n}", String(count - capacity))}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {sheet.designs.map((d, i) => (
                <div key={d.art} className="rounded-2xl border border-line-2 bg-surface-2/40 p-1.5">
                  <span className="relative block aspect-square overflow-hidden rounded-xl bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element -- an in-browser blob, nothing to optimise */}
                    <img src={previewOf(d.art)} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setDesigns(sheet.designs.filter((_, j) => j !== i))}
                      aria-label={t("cart.remove")}
                      className="tap absolute end-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white transition hover:bg-red-500"
                    >
                      <X size={13} />
                    </button>
                  </span>
                  <div className="mt-1.5">
                    <QtyStepper
                      fluid
                      size="sm"
                      value={d.copies}
                      min={1}
                      max={MAX_COPIES}
                      onChange={(copies) => setDesigns(sheet.designs.map((x, j) => (j === i ? { ...x, copies } : x)))}
                    />
                  </div>
                </div>
              ))}
              {sheet.designs.length < capacity && <AddTile onFiles={onFiles} converting={converting} className="min-h-28" />}
            </div>
          </>
        )}

        {(!empty || sheets.length > 1) && (
          <div className="flex flex-wrap gap-2">
            {sheets.length < MAX_SHEETS && (
              <button type="button" onClick={() => addSheet()} className={`${action} hover:border-[var(--c)] hover:text-[var(--c)]`}>
                <Plus size={14} />
                {t("special.addSheet")}
              </button>
            )}
            {!empty && sheets.length < MAX_SHEETS && (
              <button type="button" onClick={() => addSheet(sheet)} className={`${action} hover:border-[var(--c)] hover:text-[var(--c)]`}>
                <Copy size={14} />
                {t("special.duplicate")}
              </button>
            )}
            {!empty && (
              // A sheet that has changed is another picture: never save the one before.
              <SheetSave
                key={`${sheet.size} ${stickers.map((d) => `${d.src}×${d.copies}`).join(" ")}`}
                sheet={{ size: sheet.size, designs: stickers }}
                name={`rofoof-sheet-${active + 1}`}
                className={`${action} hover:border-[var(--c)] hover:text-[var(--c)]`}
              />
            )}
            {sheets.length > 1 && (
              <button type="button" onClick={removeSheet} className={`${action} hover:border-red-500/60 hover:text-red-500`}>
                <Trash size={14} />
                {t("special.removeSheet")}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Room for it beside the controls */}
      <div className="sticky top-0 hidden lg:block">
        {preview}
        <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-3">{t("special.previewNote")}</p>
      </div>
    </div>
  );
}
