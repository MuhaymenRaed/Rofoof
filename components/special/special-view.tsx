"use client";

import dynamic from "next/dynamic";
import { useCallback, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { UndoBar } from "@/components/dashboard/list-controls";
import { SectionHero } from "@/components/sections/section-hero";
import { specialHero } from "@/components/sections/use-section-heroes";
import { SpecialCard } from "@/components/special/special-card";
import { Plus } from "@/components/icons";
import { deleteSpecialProductAction, restoreSpecialProductAction } from "@/lib/actions/special";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import { SPECIAL_SECTION, emptySectionStyle, type SectionStyle } from "@/lib/sections";
import type { SpecialProduct } from "@/lib/special";
import { showQuery } from "@/lib/url-params";

// Each window loads the first time it is needed: the order window brings the
// image encoder and uploader with it, and a shopper just looking around should
// not pay for either.
const SpecialModal = dynamic(() => import("@/components/special/special-modal").then((m) => m.SpecialModal), {
  ssr: false,
});
const SpecialEditorModal = dynamic(
  () => import("@/components/dashboard/special-editor-modal").then((m) => m.SpecialEditorModal),
  { ssr: false },
);
const SectionEditorModal = dynamic(
  () => import("@/components/dashboard/section-editor-modal").then((m) => m.SectionEditorModal),
  { ssr: false },
);

type CSSVars = React.CSSProperties & Record<string, string>;

/**
 * /special — what the shop makes from a customer's own pictures: one card for
 * each kind of thing, and nothing to search or narrow down. A card opens the
 * window where the order is made.
 *
 * `?open=<id>` opens one product's window straight away, for a message or a post,
 * and `?kind=sticker` the first of its kind.
 *
 * An admin adds, edits and deletes the cards right here; the pencil on the
 * banner sets the page's own picture, shapes and music.
 */
export function SpecialView() {
  const { t, lang, specialProducts, sectionStyles } = useCatalog();
  const { isAdmin, ready } = useAuth();
  const params = useSearchParams();
  const admin = ready && isAdmin;

  /** null = whatever the address asks for, "" = closed */
  const [openId, setOpenId] = useState<string | null>(null);
  /** undefined = closed, null = a new product, otherwise the one being edited */
  const [editing, setEditing] = useState<SpecialProduct | null | undefined>(undefined);
  const [styling, setStyling] = useState(false);
  /** what the admin just saved for the page, until it arrives with it */
  const [style, setStyle] = useState<SectionStyle>();

  /** deleted here, whatever the page still says */
  const [gone, setGone] = useState<string[]>([]);
  const [undo, setUndo] = useState<SpecialProduct | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  const list = specialProducts.filter((p) => !gone.includes(p.id));
  const open =
    openId === null
      ? (list.find((p) => p.id === params.get("open")) ?? list.find((p) => p.kind === params.get("kind")))
      : list.find((p) => p.id === openId);

  function closeWindow() {
    setOpenId("");
    if (params.size > 0) showQuery("", { replace: true });
  }

  function remove(p: SpecialProduct) {
    setEditing(undefined);
    setFailed(false);
    setUndo(null);
    setGone((ids) => [...ids, p.id]);
    startTransition(async () => {
      const res = await deleteSpecialProductAction(p.id).catch(() => null);
      if (!res?.ok && res?.error !== "not_found") {
        setGone((ids) => ids.filter((id) => id !== p.id));
        setFailed(true);
        return;
      }
      setUndo(p);
    });
  }
  function putBack(p: SpecialProduct) {
    setUndo(null);
    startTransition(async () => {
      const res = await restoreSpecialProductAction(p.id).catch(() => null);
      if (!res?.ok) return setFailed(true);
      setGone((ids) => ids.filter((id) => id !== p.id));
    });
  }
  const dismissUndo = useCallback(() => setUndo(null), []);

  const hero = specialHero(t);
  // Whole rows where there is room for them.
  const columns = list.length <= 3 ? "lg:grid-cols-3" : list.length % 4 === 0 ? "lg:grid-cols-4" : "lg:grid-cols-5";

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6" style={{ "--c": CUSTOM_ORDER_COLOR } as CSSVars}>
      <SectionHero
        {...hero}
        code={SPECIAL_SECTION}
        sectionStyle={style}
        onEdit={admin ? () => setStyling(true) : undefined}
      />

      {/* How it works, in three glances */}
      <ol id="tour-special-steps" className="stagger mt-4 grid grid-cols-3 gap-2.5">
        {(["special.step1", "special.step2", "special.step3"] as const).map((key, i) => (
          <li key={key} className="rounded-2xl border border-line-2 bg-surface p-3 text-center sm:flex sm:items-center sm:gap-3 sm:text-start">
            <span
              className="mx-auto grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-black text-white sm:mx-0"
              style={{ background: CUSTOM_ORDER_COLOR }}
            >
              {i + 1}
            </span>
            <span className="mt-1.5 block text-[11px] font-bold leading-snug text-ink-2 sm:mt-0 sm:text-xs">{t(key)}</span>
          </li>
        ))}
      </ol>

      {admin && (
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => setEditing(null)}
            className="tap cta flex h-11 items-center gap-2 rounded-xl border border-dashed border-brand/50 bg-brand-soft px-4 text-sm font-bold text-brand transition hover:bg-brand hover:text-white max-sm:w-full max-sm:justify-center"
          >
            <Plus size={17} />
            {t("dash.special.new")}
          </button>
        </div>
      )}
      {undo && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-line-2">
          <UndoBar
            message={t("dash.special.deleted").replace("{name}", lang === "ar" ? undo.nameAr : undo.nameEn || undo.nameAr)}
            undoLabel={t("list.undo")}
            onUndo={() => putBack(undo)}
            onDismiss={dismissUndo}
            pending={pending}
          />
        </div>
      )}
      {failed && (
        <p role="alert" className="mt-4 rounded-2xl bg-red-500/10 px-5 py-3 text-xs font-bold text-red-500">
          {t("dash.saveFailed")}
        </p>
      )}

      {list.length === 0 ? (
        <div className="mt-5 grid place-items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-16 text-center">
          <p className="font-bold text-ink">{t("special.empty")}</p>
        </div>
      ) : (
        <div className={`stagger mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 ${columns}`}>
          {list.map((p, i) => (
            <SpecialCard
              key={p.id}
              product={p}
              onOpen={(x) => setOpenId(x.id)}
              onEdit={admin ? setEditing : undefined}
              onDelete={admin ? remove : undefined}
              wide={i === list.length - 1 && i % 2 === 0}
              priority={i < 2}
            />
          ))}
        </div>
      )}

      {open && <SpecialModal key={open.id} product={open} onClose={closeWindow} />}
      {admin && editing !== undefined && (
        <SpecialEditorModal
          product={editing}
          onClose={() => setEditing(undefined)}
          onSaved={() => setEditing(undefined)}
          onDelete={remove}
        />
      )}
      {admin && styling && (
        <SectionEditorModal
          name={hero.title}
          saved={style ?? sectionStyles[SPECIAL_SECTION] ?? emptySectionStyle(SPECIAL_SECTION)}
          hero={hero}
          onClose={() => setStyling(false)}
          onSaved={(next) => {
            setStyling(false);
            setStyle(next);
          }}
        />
      )}
    </div>
  );
}
