"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { ListMore, revealedRow, useCollapsible } from "@/components/dashboard/list-controls";
import { Pencil } from "@/components/dashboard/dash-icons";
import { lookFor } from "@/components/season/snow-field";
import { CategoryIcon } from "@/components/ui/category-icon";
import { RetryImage } from "@/components/ui/retry-image";
import { Switch } from "@/components/ui/switch";
import { Home, Share, Sound, Snowflake, Sparkles } from "@/components/icons";
import { saveSectionStyleAction } from "@/lib/actions/sections";
import { CUSTOM_ORDER_COLOR } from "@/lib/products";
import {
  HOME_SECTION,
  SECTION_CODE_RE,
  SPECIAL_SECTION,
  emptySectionStyle,
  inSection,
  sectionCovers,
  sectionHref,
  type SectionStyle,
} from "@/lib/sections";
import type { DictKey } from "@/lib/i18n";

const SectionEditorModal = dynamic(
  () => import("@/components/dashboard/section-editor-modal").then((m) => m.SectionEditorModal),
  { ssr: false },
);

/**
 * Every page that can wear its own look and sound: the home page, special
 * orders, then one row per category. What falls and what plays switch on and
 * off right here; the rest is behind "Edit".
 */
export function SectionsManager({
  popularity,
  missing,
}: {
  /** product ids by units ordered, most first */
  popularity: string[];
  /** the SQL behind the newest fields hasn't been run */
  missing: boolean;
}) {
  const { t, lang, products, categories, sectionStyles, siteSettings } = useCatalog();
  const router = useRouter();
  /** What was changed here, over what the page arrived with. */
  const [changed, setChanged] = useState<Record<string, SectionStyle>>({});
  const [editing, setEditing] = useState<string | null>(null);
  const [failed, setFailed] = useState<DictKey | null>(null);
  const [pending, startTransition] = useTransition();
  const sectionRef = useRef<HTMLElement>(null);

  const styleOf = (code: string) => changed[code] ?? sectionStyles[code] ?? emptySectionStyle(code);

  const ranked = useMemo(() => {
    const rank = new Map(popularity.map((id, i) => [id, i]));
    const at = (id: string) => rank.get(id) ?? Number.MAX_SAFE_INTEGER;
    return [...products].sort((a, b) => at(a.id) - at(b.id) || b.order - a.order);
  }, [products, popularity]);

  const pages = useMemo(() => {
    const covers = new Map(sectionCovers(categories, ranked).map((c) => [c.code, c.image]));
    return [
      { code: HOME_SECTION, name: t("dash.sections.home"), cover: "", icon: <Home size={20} /> },
      { code: SPECIAL_SECTION, name: t("special.page.title"), cover: "", icon: <Sparkles size={20} /> },
      ...categories
        .filter((c) => SECTION_CODE_RE.test(c.code) && c.code !== HOME_SECTION && c.code !== SPECIAL_SECTION)
        .map((c) => ({
          code: c.code,
          name: lang === "ar" ? c.nameAr : c.nameEn || c.nameAr,
          cover: covers.get(c.code) ?? "",
          icon: <CategoryIcon name={c.icon} size={20} />,
        })),
    ];
  }, [categories, ranked, lang, t]);
  const list = useCollapsible(pages, sectionRef);

  /** Show the change, save it, and undo it if saving didn't work. */
  function apply(next: SectionStyle) {
    const before = changed;
    setFailed(null);
    setChanged({ ...changed, [next.code]: next });
    startTransition(async () => {
      const res = await saveSectionStyleAction(next);
      if (!res.ok) {
        setChanged(before);
        setFailed(res.error === "migration_missing" ? "dash.migrationSections" : "dash.saveFailed");
        return;
      }
      router.refresh();
    });
  }

  /** What the page's own banner is built from — see SectionView and SpecialView. */
  function heroOf(code: string) {
    if (code === HOME_SECTION) return null;
    if (code === SPECIAL_SECTION) {
      return { title: t("special.page.title"), tagline: t("special.page.tagline"), sheetArt: true, accent: CUSTOM_ORDER_COLOR };
    }
    const category = categories.find((c) => c.code === code);
    const shelf = ranked.filter((p) => inSection(p, code));
    return {
      title: pages.find((p) => p.code === code)?.name ?? code,
      meta: t("section.count").replace("{n}", String(shelf.length)),
      icon: category?.icon,
      art: shelf.flatMap((p) => (p.image ? [p.image] : [])).slice(0, 3),
      accent: category?.group === "type" ? "var(--brand)" : "var(--accent-2)",
    };
  }

  const open = pages.find((p) => p.code === editing);

  return (
    <section ref={sectionRef} className="scroll-mt-24 rounded-2xl border border-line-2 bg-surface card-shadow">
      <div className="border-b border-line-2 p-5">
        <h2 className="text-sm font-extrabold text-ink">{t("dash.sections")}</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-3">{t("dash.sections.hint")}</p>
      </div>

      {missing && (
        <p role="alert" className="border-b border-line-2 bg-amber-500/10 px-5 py-3 text-xs font-bold leading-relaxed text-amber-700 dark:text-amber-400">
          {t("dash.sections.missing")}
        </p>
      )}
      {failed && (
        <p role="alert" className="border-b border-line-2 bg-red-500/10 px-5 py-3 text-xs font-bold text-red-500">
          {t(failed)}
        </p>
      )}

      <ul className="divide-y divide-line-2">
        {list.visible.map((page, i) => {
          const row = revealedRow(list, i);
          const style = styleOf(page.code);
          const image = style.coverUrl || style.imageUrl || page.cover;
          // The home page's two tracks have a panel of their own, above.
          const music = page.code === HOME_SECTION ? "" : style.musicUrl;
          // A switch only where it has something to switch: with no season on
          // and no shapes of its own, "on" and "off" would look the same.
          const canFall = lookFor({ ...style, particlesActive: true }, siteSettings.season) !== null;
          const summary = [
            style.imageUrl && t("dash.sections.hasImage"),
            style.coverUrl && t("dash.sections.hasCover"),
            style.particleImages.length > 0 &&
              t("dash.sections.hasShapes").replace("{n}", String(style.particleImages.length)),
            music && (style.musicTitle || t("dash.sections.music")),
          ].filter(Boolean);
          return (
            <li key={page.code} className={`p-4 sm:px-5 ${row.className ?? ""}`} style={row.style}>
              <div className="flex items-center gap-3.5">
                <span className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-ink-3">
                  {image ? <RetryImage src={image} alt="" fill sizes="48px" className="object-cover" /> : page.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-ink">{page.name}</p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] font-semibold leading-relaxed text-ink-3">
                    {summary.length > 0 ? summary.join(lang === "ar" ? "، " : ", ") : t("dash.sections.default")}
                  </p>
                </div>
                <Link
                  href={sectionHref(page.code)}
                  aria-label={`${t("dash.sections.open")}: ${page.name}`}
                  className="tap grid h-9 w-9 shrink-0 place-items-center rounded-xl text-ink-3 transition hover:bg-surface-2 hover:text-brand"
                >
                  <Share size={16} />
                </Link>
                <button
                  type="button"
                  onClick={() => setEditing(page.code)}
                  className="tap inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-line px-3.5 py-2 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand disabled:opacity-50"
                >
                  <Pencil size={14} />
                  {t("dash.edit")}
                </button>
              </div>

              {(canFall || music) && (
                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2.5 ps-[3.875rem]">
                  {canFall && (
                    <span className="flex items-center gap-2 text-[11px] font-semibold text-ink-2">
                      <Snowflake size={14} className="text-accent-2" />
                      {t("dash.sections.particles")}
                      <Switch
                        on={style.particlesActive}
                        disabled={pending}
                        label={`${t("dash.sections.particles")}: ${page.name}`}
                        onClick={() => apply({ ...style, particlesActive: !style.particlesActive })}
                      />
                    </span>
                  )}
                  {music && (
                    <span className="flex items-center gap-2 text-[11px] font-semibold text-ink-2">
                      <Sound size={14} className="text-accent-2" />
                      {t("dash.sections.music")}
                      <Switch
                        on={style.musicActive}
                        disabled={pending}
                        label={`${t("dash.sections.music")}: ${page.name}`}
                        onClick={() => apply({ ...style, musicActive: !style.musicActive })}
                      />
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ListMore c={list} showAll={t("list.showAll")} collapseLabel={t("list.collapse")} />

      {open && (
        <SectionEditorModal
          key={open.code}
          name={open.name}
          saved={styleOf(open.code)}
          hero={heroOf(open.code)}
          onClose={() => setEditing(null)}
          onSaved={(style) => {
            setEditing(null);
            setChanged((prev) => ({ ...prev, [style.code]: style }));
            router.refresh();
          }}
        />
      )}
    </section>
  );
}
