"use client";

import { useMemo, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { EditorDialog, Field } from "@/components/dashboard/editor-dialog";
import { MediaGrid } from "@/components/dashboard/media-grid";
import { SectionHero } from "@/components/sections/section-hero";
import { lookFor, SnowField } from "@/components/season/snow-field";
import { Switch } from "@/components/ui/switch";
import { Snowflake, Sound } from "@/components/icons";
import { saveSectionStyleAction } from "@/lib/actions/sections";
import { MAX_PARTICLE_IMAGES, emptySectionStyle, type SectionStyle } from "@/lib/sections";
import { uploadAudio } from "@/lib/upload-audio";
import { uploadDisplayImage, uploadImagePair } from "@/lib/upload-image";
import { toShape } from "@/lib/webp";
import type { DictKey } from "@/lib/i18n";

const SHAPE_SIZE = 256;
/** Past this, a track is worth a word about the connections it will play over. */
const BIG_AUDIO_MB = 3;

/** A hidden file input behind a button that looks like one. */
function PickFile({
  accept,
  onPick,
  disabled,
  children,
}: {
  accept: string;
  onPick: (file: File) => void;
  disabled: boolean;
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) onPick(file);
        }}
      />
      <button
        type="button"
        disabled={disabled}
        onClick={() => input.current?.click()}
        className="tap rounded-xl border border-line bg-surface px-4 py-2 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand disabled:opacity-50"
      >
        {children}
      </button>
    </>
  );
}

function RemoveButton({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap rounded-xl px-3 py-2 text-xs font-bold text-ink-3 transition hover:text-red-500"
    >
      {children}
    </button>
  );
}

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

/**
 * How one page of the shop looks and sounds: its banner, what falls on it and
 * its music. The banner at the top is the page's own, live, with the shapes
 * falling in it — so what is being made is on screen while it is being made.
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
  /** what the page's banner is built from; null for the home page, whose hero is its own */
  hero: Omit<ComponentProps<typeof SectionHero>, "code" | "sectionStyle" | "look"> | null;
  onClose: () => void;
  onSaved: (style: SectionStyle) => void;
}) {
  const { t, siteSettings } = useCatalog();
  const [draft, setDraft] = useState(saved);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<DictKey | null>(null);
  const [pending, startTransition] = useTransition();

  const [imageBusy, setImageBusy] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [shapesBusy, setShapesBusy] = useState(false);
  const [opaque, setOpaque] = useState(false);
  /** 0–1 while a track is on its way up */
  const [progress, setProgress] = useState<number | null>(null);
  const [audioNote, setAudioNote] = useState<{ text: string; bad: boolean } | null>(null);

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

  async function pickImage(file: File) {
    setImageFailed(false);
    setImageBusy(true);
    const url = await uploadDisplayImage(file, "sections").catch(() => null);
    setImageBusy(false);
    if (url) change({ imageUrl: url });
    else setImageFailed(true);
  }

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

  async function pickMusic(file: File) {
    setAudioNote(null);
    setProgress(0);
    const res = await uploadAudio(file, setProgress).catch(
      () => ({ ok: false, error: "upload_failed" }) as const,
    );
    setProgress(null);
    if (!res.ok) {
      setAudioNote({ text: t(res.error === "bad_audio" ? "dash.sections.badAudio" : "dash.sections.audioFailed"), bad: true });
      return;
    }
    change({ musicUrl: res.url, musicActive: true });
    const mb = file.size / 1024 / 1024;
    if (mb > BIG_AUDIO_MB) setAudioNote({ text: t("dash.sections.audioBig").replace("{n}", mb.toFixed(1)), bad: false });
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
      uploading={imageBusy || shapesBusy || progress !== null}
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
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <PickFile accept="image/*" onPick={pickImage} disabled={imageBusy}>
                {t(draft.imageUrl ? "dash.sections.replace" : "dash.sections.image")}
              </PickFile>
              {draft.imageUrl && (
                <RemoveButton onClick={() => change({ imageUrl: "" })}>{t("dash.sections.remove")}</RemoveButton>
              )}
              <p className="min-w-40 flex-1 text-[11px] leading-relaxed text-ink-3">{t("dash.sections.imageHint")}</p>
            </div>
            {imageFailed && (
              <p role="alert" className="mt-2 text-[11px] font-bold text-red-500">
                {t("dash.media.failed")}
              </p>
            )}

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
                onBusy={setShapesBusy}
              />
              {opaque && (
                <p role="status" className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {t("dash.sections.opaque")}
                </p>
              )}
            </>
          )}
        </Part>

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
          {draft.musicUrl && (
            <div className="mb-3 space-y-3.5">
              {/* Nothing is downloaded until the admin presses play. */}
              <audio key={draft.musicUrl} src={draft.musicUrl} controls preload="none" className="w-full" />
              <Field label={t("dash.sections.musicTitle")}>
                <input value={draft.musicTitle} onChange={(e) => change({ musicTitle: e.target.value })} maxLength={120} className="dash-input" />
              </Field>
              <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line-2 bg-surface-2/40 p-3">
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
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <PickFile accept="audio/mpeg,.mp3" onPick={pickMusic} disabled={progress !== null}>
              {t(draft.musicUrl ? "dash.sections.replace" : "dash.sections.audio")}
            </PickFile>
            {draft.musicUrl && progress === null && (
              <RemoveButton
                onClick={() => {
                  setAudioNote(null);
                  change({ musicUrl: "", musicTitle: "", musicActive: false });
                }}
              >
                {t("dash.sections.remove")}
              </RemoveButton>
            )}
            {progress !== null && (
              <span
                role="progressbar"
                aria-label={t("dash.sections.uploading")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress * 100)}
                className="h-2 min-w-32 flex-1 overflow-hidden rounded-full bg-surface-3"
              >
                <span
                  className="block h-full origin-left rounded-full bg-brand transition-transform duration-200 rtl:origin-right"
                  style={{ transform: `scaleX(${progress})` }}
                />
              </span>
            )}
          </div>
          {audioNote && (
            <p
              role={audioNote.bad ? "alert" : "status"}
              className={`mt-2 text-[11px] font-bold ${audioNote.bad ? "text-red-500" : "text-amber-700 dark:text-amber-400"}`}
            >
              {audioNote.text}
            </p>
          )}
        </Part>
      </div>
    </EditorDialog>
  );
}
