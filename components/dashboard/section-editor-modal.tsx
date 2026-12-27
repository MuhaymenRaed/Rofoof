"use client";

import { useMemo, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { AudioField } from "@/components/dashboard/audio-field";
import { EditorDialog, Field } from "@/components/dashboard/editor-dialog";
import { MediaGrid } from "@/components/dashboard/media-grid";
import { PickFile, RemoveButton } from "@/components/dashboard/pick-file";
import { SectionHero } from "@/components/sections/section-hero";
import { lookFor, SnowField } from "@/components/season/snow-field";
import { RetryImage } from "@/components/ui/retry-image";
import { Switch } from "@/components/ui/switch";
import { Photo, Snowflake, Sound } from "@/components/icons";
import { saveSectionStyleAction } from "@/lib/actions/sections";
import { MAX_PARTICLE_IMAGES, emptySectionStyle, type SectionStyle } from "@/lib/sections";
import { uploadDisplayImage, uploadImagePair } from "@/lib/upload-image";
import { toShape } from "@/lib/webp";
import type { DictKey } from "@/lib/i18n";

const SHAPE_SIZE = 256;

/** One of the things a page can wear, with its on/off switch beside its name. */
function Part({
  icon,
  title,
  hint,
  toggle,
  children,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
  toggle?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="border-t border-line-2 pt-5">
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-accent-2-soft text-accent-2">{icon}</span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[13px] font-extrabold text-ink">{title}</h3>
          <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">{hint}</p>
        </div>
        {toggle}
      </div>
      {children && <div className="mt-3.5">{children}</div>}
    </section>
  );
}

/** One replaceable picture: what is there now, and the two things to do to it. */
function PictureSlot({
  title,
  hint,
  url,
  /** what customers see while the admin hasn't set one */
  fallback,
  shape,
  onChange,
  onBusy,
}: {
  title: string;
  hint: string;
  url: string;
  fallback?: string;
  shape: string;
  onChange: (url: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useCatalog();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const shown = url || fallback;

  async function pick(file: File) {
    setFailed(false);
    setBusy(true);
    onBusy(true);
    const next = await uploadDisplayImage(file, "sections").catch(() => null);
    setBusy(false);
    onBusy(false);
    if (next) onChange(next);
    else setFailed(true);
  }

  return (
    <div className="flex gap-3.5 rounded-2xl border border-line-2 bg-surface-2/40 p-3.5">
      <span className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line-2 bg-surface text-ink-3 ${shape}`}>
        {shown ? (
          <RetryImage src={shown} alt="" fill sizes="120px" className={`object-cover ${url ? "" : "opacity-60"}`} />
        ) : (
          <Photo size={20} />
        )}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-extrabold text-ink">{title}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">{hint}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
          <PickFile accept="image/*" onPick={pick} disabled={busy}>
            {t(busy ? "dash.sections.uploading" : url ? "dash.sections.replace" : "dash.sections.image")}
          </PickFile>
          {url && !busy && <RemoveButton onClick={() => onChange("")}>{t("dash.sections.remove")}</RemoveButton>}
        </div>
        {failed && (
          <p role="alert" className="mt-2 text-[11px] font-bold text-red-500">
            {t("dash.media.failed")}
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * How one page of the shop looks and sounds: its two pictures, its words, what
 * falls on it and its music. The banner at the top is the page's own, live, with
 * the shapes falling in it — so what is being made is on screen while it is
 * being made. Opens from the dashboard and from the pencil on the page itself.
 */
export function SectionEditorModal({
  name,
  saved,
  hero,
  onClose,
  onSaved,
}: {
  name: string;
  saved: SectionStyle;
  /** what the page's banner is built from; null for the home page, whose hero
   *  is its own and whose two tracks have a panel of their own */
  hero: Omit<ComponentProps<typeof SectionHero>, "code" | "sectionStyle" | "look" | "onEdit"> | null;
  onClose: () => void;
  onSaved: (style: SectionStyle) => void;
}) {
  const { t, siteSettings } = useCatalog();
  const [draft, setDraft] = useState(saved);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<DictKey | null>(null);
  const [pending, startTransition] = useTransition();
  /** files on their way up, by which part they are for */
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const busyWith = (part: string) => (b: boolean) => setBusy((prev) => ({ ...prev, [part]: b }));
  const [opaque, setOpaque] = useState(false);

  /** Every edit goes through here: an upload finishes onto whatever the draft
   *  has become, and leaving with changes can ask first. */
  const change = (patch: Partial<SectionStyle> | ((d: SectionStyle) => Partial<SectionStyle>)) => {
    setTouched(true);
    setError(null);
    setDraft((d) => ({ ...d, ...(typeof patch === "function" ? patch(d) : patch) }));
  };

  // Built from only what decides it, so typing a title doesn't restart the fall.
  const { code, particlesActive, particleImages } = draft;
  const look = useMemo(
    () => lookFor({ ...emptySectionStyle(code), particlesActive, particleImages }, siteSettings.season),
    [code, particlesActive, particleImages, siteSettings.season],
  );

  async function uploadShape(file: File): Promise<string | null> {
    const shape = await toShape(file, SHAPE_SIZE);
    if (!shape) return null;
    const res = await uploadImagePair({
      bucket: "product-images",
      base: `shapes/${crypto.randomUUID()}`,
      // One small file: it is only ever drawn a few dozen pixels wide.
      image: { full: shape.image, variants: [] },
      maxDimension: SHAPE_SIZE,
    });
    if (!res.ok) return null;
    if (shape.opaque) setOpaque(true);
    return res.url;
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await saveSectionStyleAction(draft);
      if (!res.ok) {
        setError(res.error === "migration_missing" ? "dash.migrationSections" : "dash.saveFailed");
        return;
      }
      onSaved({ ...draft, musicActive: draft.musicActive && draft.musicUrl !== "" });
    });
  }

  return (
    <EditorDialog
      title={t("dash.sections.edit").replace("{name}", name)}
      dirty={touched}
      saving={pending}
      uploading={Object.values(busy).some(Boolean)}
      error={error && t(error)}
      saveLabel={t("dash.sections.save")}
      onSave={save}
      onClose={onClose}
    >
      <div className="space-y-6">
        {hero ? (
          <section>
            {/* The page's own banner. `inert`: a picture of the page, not a
                second copy of it to tab through. */}
            <div inert>
              <SectionHero {...hero} code={code} sectionStyle={draft} look={look} />
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2">
              <PictureSlot
                title={t("dash.sections.panel")}
                hint={t("dash.sections.panelHint")}
                url={draft.imageUrl}
                shape="h-20 w-28"
                onChange={(imageUrl) => change({ imageUrl })}
                onBusy={busyWith("panel")}
              />
              <PictureSlot
                title={t("dash.sections.cover")}
                hint={t("dash.sections.coverHint")}
                url={draft.coverUrl}
                fallback={hero.sheetArt ? undefined : hero.art?.[0]}
                shape="h-24 w-[4.5rem]"
                onChange={(coverUrl) => change({ coverUrl })}
                onBusy={busyWith("cover")}
              />
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Field label={t("dash.sections.titleAr")}>
                <input value={draft.titleAr} onChange={(e) => change({ titleAr: e.target.value })} placeholder={name} maxLength={80} dir="rtl" className="dash-input" />
              </Field>
              <Field label={t("dash.sections.titleEn")}>
                <input value={draft.titleEn} onChange={(e) => change({ titleEn: e.target.value })} maxLength={80} dir="ltr" className="dash-input" />
              </Field>
              <Field label={t("dash.sections.taglineAr")}>
                <input value={draft.taglineAr} onChange={(e) => change({ taglineAr: e.target.value })} maxLength={200} dir="rtl" className="dash-input" />
              </Field>
              <Field label={t("dash.sections.taglineEn")}>
                <input value={draft.taglineEn} onChange={(e) => change({ taglineEn: e.target.value })} maxLength={200} dir="ltr" className="dash-input" />
              </Field>
            </div>
          </section>
        ) : (
          // The home page has a hero of its own, so only what falls is shown.
          <div aria-hidden="true" className="relative isolate h-36 overflow-hidden rounded-2xl border border-line-2 bg-bg">
            <SnowField role="hero" look={look} />
          </div>
        )}

        <Part
          icon={<Snowflake size={17} />}
          title={t("dash.sections.particles")}
          hint={t("dash.sections.particlesHint")}
          toggle={
            <Switch
              on={draft.particlesActive}
              onClick={() => change({ particlesActive: !draft.particlesActive })}
              label={t("dash.sections.particles")}
            />
          }
        >
          {draft.particlesActive && (
            <>
              <MediaGrid
                urls={draft.particleImages}
                onChange={(update) => change((d) => ({ particleImages: update(d.particleImages) }))}
                upload={uploadShape}
                max={MAX_PARTICLE_IMAGES}
                shapes
                onBusy={busyWith("shapes")}
              />
              {opaque && (
                <p role="status" className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {t("dash.sections.opaque")}
                </p>
              )}
            </>
          )}
        </Part>

        {hero && (
          <Part
            icon={<Sound size={17} />}
            title={t("dash.sections.music")}
            hint={t("dash.sections.musicHint")}
            toggle={
              draft.musicUrl && (
                <Switch
                  on={draft.musicActive}
                  onClick={() => change({ musicActive: !draft.musicActive })}
                  label={t("dash.sections.music")}
                />
              )
            }
          >
            <AudioField
              track={{ url: draft.musicUrl, title: draft.musicTitle }}
              onTrack={(musicUrl) =>
                change(musicUrl ? { musicUrl, musicActive: true } : { musicUrl: "", musicTitle: "", musicActive: false })
              }
              onTitle={(musicTitle) => change({ musicTitle })}
              onBusy={busyWith("music")}
            />
            {draft.musicUrl && (
              <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line-2 bg-surface-2/40 p-3">
                <span>
                  <span className="block text-[13px] font-semibold text-ink">{t("dash.sections.loop")}</span>
                  <span className="mt-0.5 block text-[11px] text-ink-3">{t("dash.sections.loopHint")}</span>
                </span>
                <input
                  type="checkbox"
                  checked={draft.musicLoop}
                  onChange={(e) => change({ musicLoop: e.target.checked })}
                  className="h-5 w-5 shrink-0"
                />
              </label>
            )}
          </Part>
        )}
      </div>
    </EditorDialog>
  );
}
