"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { DeleteQuestion } from "@/components/dashboard/delete-question";
import { ListMore, revealedRow, UndoBar, useCollapsible } from "@/components/dashboard/list-controls";
import { Pencil } from "@/components/dashboard/dash-icons";
import { KindMark } from "@/components/special/kind-mark";
import { RetryImage } from "@/components/ui/retry-image";
import { Switch } from "@/components/ui/switch";
import { ChevronDown, Plus, Share, Sound, Trash } from "@/components/icons";
import {
  deleteSpecialProductAction,
  orderSpecialProductsAction,
  restoreSpecialProductAction,
  setSpecialActiveAction,
} from "@/lib/actions/special";
import { formatPrice } from "@/lib/format";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { hasTwoSizes, KIND_KEY, SHEET, sheetSizes, sizeKey, type SpecialProduct } from "@/lib/special";
import type { DictKey } from "@/lib/i18n";

type CSSVars = React.CSSProperties & Record<string, string>;

/** Every price a product charges, named: what the admin set, at a glance. */
function pricesOf(p: SpecialProduct): { key: DictKey; amount: number }[] {
  const small = p.priceSmall ?? p.price;
  return [
    ...(p.kind === "sticker"
      ? sheetSizes(p).map((s) => ({ key: SHEET[s].labelKey, amount: s === "large" ? p.price : small }))
      : hasTwoSizes(p)
        ? [
            { key: sizeKey(p.kind, "large"), amount: p.price },
            { key: sizeKey(p.kind, "small"), amount: small },
          ]
        : [{ key: p.kind === "poster" ? ("special.perImage" as const) : ("special.perPiece" as const), amount: p.price }]),
    ...(p.pricePerSticker > 0 ? [{ key: "dash.special.eachSticker" as const, amount: p.pricePerSticker }] : []),
    ...(p.waterproofExtra !== null ? [{ key: "dash.special.waterproof" as const, amount: p.waterproofExtra }] : []),
  ];
}

const SpecialEditorModal = dynamic(
  () => import("@/components/dashboard/special-editor-modal").then((m) => m.SpecialEditorModal),
  { ssr: false },
);

/**
 * Every special product, in the order customers see them. Changes show at once
 * and are put back if the save fails, so the list never claims something the
 * shop isn't doing.
 */
export function SpecialManager({ initial, missing }: { initial: SpecialProduct[]; missing: boolean }) {
  const { t, lang } = useCatalog();
  const router = useRouter();
  const [products, setProducts] = useState(initial);
  const [editing, setEditing] = useState<SpecialProduct | null | undefined>(undefined);
  /** the product being asked about */
  const [asking, setAsking] = useState<string | null>(null);
  /** the last one deleted, and where in the list it was */
  const [undo, setUndo] = useState<{ product: SpecialProduct; at: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();
  const nameOf = (p: SpecialProduct) => (lang === "ar" ? p.nameAr : p.nameEn || p.nameAr);
  const sectionRef = useRef<HTMLElement>(null);
  const list = useCollapsible(products, sectionRef);

  /** Show the change, save it, and undo it if saving didn't work. */
  function apply(next: SpecialProduct[], save: () => Promise<{ ok: boolean }>, done?: () => void) {
    const before = products;
    setFailed(false);
    setUndo(null);
    setProducts(next);
    startTransition(async () => {
      const res = await save().catch(() => ({ ok: false }));
      if (!res.ok) {
        setProducts(before);
        setFailed(true);
        return;
      }
      done?.();
      router.refresh();
    });
  }

  function remove(product: SpecialProduct) {
    setEditing(undefined);
    setAsking(null);
    const at = products.findIndex((x) => x.id === product.id);
    apply(
      products.filter((x) => x.id !== product.id),
      () => deleteSpecialProductAction(product.id),
      () => setUndo({ product, at }),
    );
  }
  const dismissUndo = useCallback(() => setUndo(null), []);

  function move(index: number, by: -1 | 1) {
    const to = index + by;
    if (to < 0 || to >= products.length) return;
    const next = [...products];
    [next[index], next[to]] = [next[to], next[index]];
    apply(next, () => orderSpecialProductsAction(next.map((p) => p.id)));
  }

  return (
    <section
      ref={sectionRef}
      style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}
      className="scroll-mt-24 rounded-2xl border border-line-2 bg-surface card-shadow"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line-2 p-5">
        <div className="min-w-0 max-w-xl">
          <h2 className="text-sm font-extrabold text-ink">{t("dash.special")}</h2>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-3">{t("dash.special.hint")}</p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/special"
            className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-bold text-ink-2 transition hover:border-[var(--c)] hover:text-[var(--c)]"
          >
            <Share size={14} />
            {t("dash.sections.open")}
          </Link>
          <button
            type="button"
            onClick={() => setEditing(null)}
            disabled={missing}
            className="tap cta inline-flex items-center gap-1.5 rounded-xl bg-[var(--c)] px-4 py-2.5 text-xs font-bold text-white transition disabled:opacity-50"
          >
            <Plus size={14} />
            {t("dash.special.new")}
          </button>
        </div>
      </div>

      {missing && (
        <p role="alert" className="border-b border-line-2 bg-amber-500/10 px-5 py-3 text-xs font-bold leading-relaxed text-amber-700 dark:text-amber-400">
          {t("dash.special.missing")}
        </p>
      )}
      {failed && (
        <p role="alert" className="border-b border-line-2 bg-red-500/10 px-5 py-3 text-xs font-bold text-red-500">
          {t("dash.saveFailed")}
        </p>
      )}

      {undo && (
        <UndoBar
          message={t("dash.special.deleted").replace("{name}", nameOf(undo.product))}
          undoLabel={t("list.undo")}
          onUndo={() =>
            apply(products.toSpliced(undo.at, 0, undo.product), () => restoreSpecialProductAction(undo.product.id))
          }
          onDismiss={dismissUndo}
          pending={pending}
        />
      )}

      {products.length === 0 ? (
        <div className="px-5 py-12 text-center">
          <p className="text-sm font-bold text-ink">{t("dash.special.empty")}</p>
          <p className="mx-auto mt-1.5 max-w-md text-[12px] leading-relaxed text-ink-3">{t("dash.special.emptyHint")}</p>
        </div>
      ) : (
        <ul className="divide-y divide-line-2">
          {list.visible.map((p, i) => {
            const row = revealedRow(list, i);
            const name = nameOf(p);
            return (
              <li key={p.id} className={`p-4 sm:px-5 ${row.className ?? ""}`} style={row.style}>
                <div className={`flex items-center gap-3.5 transition-opacity ${p.active ? "" : "opacity-55"}`}>
                  {p.samples[0] ? (
                    <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-surface-2">
                      <RetryImage src={p.samples[0]} alt="" fill sizes="56px" className="object-cover" />
                    </span>
                  ) : (
                    <span className="grid h-14 w-14 shrink-0 place-items-center">
                      <KindMark kind={p.kind} />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-bold text-ink">{name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-ink-3">
                      <span className="rounded-full bg-[color-mix(in_srgb,var(--c)_12%,transparent)] px-2 py-0.5 text-[10px] font-bold text-[var(--c)]">
                        {t(KIND_KEY[p.kind])}
                      </span>
                      <span>{t(hasTwoSizes(p) ? "dash.special.sizesBoth" : "dash.special.sizesOne")}</span>
                      {p.musicUrl && <Sound size={12} aria-label={t("dash.sections.music")} />}
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-semibold text-ink-3">
                      {pricesOf(p).map(({ key, amount }) => (
                        <span key={key}>
                          {t(key)} <b className="tabular-nums text-ink">{formatPrice(amount, lang)}</b>
                        </span>
                      ))}
                    </p>
                  </div>
                  <Switch
                    on={p.active}
                    disabled={pending}
                    label={`${t("dash.special.active")}: ${name}`}
                    onClick={() =>
                      apply(
                        products.map((x) => (x.id === p.id ? { ...x, active: !p.active } : x)),
                        () => setSpecialActiveAction(p.id, !p.active),
                      )
                    }
                  />
                </div>

                {asking === p.id ? (
                  <DeleteQuestion
                    question={t("dash.special.deleteAsk").replace("{name}", name)}
                    onYes={() => remove(p)}
                    onNo={() => setAsking(null)}
                    className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/40 bg-red-500/8 p-3"
                  />
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditing(p)}
                      className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink-2 transition hover:border-[var(--c)] hover:text-[var(--c)]"
                    >
                      <Pencil size={14} />
                      {t("dash.edit")}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAsking(p.id)}
                      disabled={pending}
                      className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink-2 transition hover:border-red-500/60 hover:text-red-500 disabled:opacity-50"
                    >
                      <Trash size={14} />
                      {t("dash.special.delete")}
                    </button>
                    {products.length > 1 && (
                      <span className="ms-auto flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => move(i, -1)}
                          disabled={pending || i === 0}
                          aria-label={`${t("dash.special.up")}: ${name}`}
                          className="tap grid h-9 w-9 place-items-center rounded-xl border border-line text-ink-2 transition hover:border-[var(--c)] hover:text-[var(--c)] disabled:opacity-35"
                        >
                          <ChevronDown size={16} className="rotate-180" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(i, 1)}
                          disabled={pending || i === products.length - 1}
                          aria-label={`${t("dash.special.down")}: ${name}`}
                          className="tap grid h-9 w-9 place-items-center rounded-xl border border-line text-ink-2 transition hover:border-[var(--c)] hover:text-[var(--c)] disabled:opacity-35"
                        >
                          <ChevronDown size={16} />
                        </button>
                      </span>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <ListMore c={list} showAll={t("list.showAll")} collapseLabel={t("list.collapse")} />

      {editing !== undefined && (
        <SpecialEditorModal
          product={editing}
          onClose={() => setEditing(undefined)}
          onSaved={(saved) => {
            setEditing(undefined);
            // A new one goes last, as customers see it.
            setProducts((prev) =>
              prev.some((p) => p.id === saved.id) ? prev.map((p) => (p.id === saved.id ? saved : p)) : [...prev, saved],
            );
            router.refresh();
          }}
          onDelete={remove}
        />
      )}
    </section>
  );
}
