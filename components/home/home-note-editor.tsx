"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/components/providers/store-provider";
import { HomeNoteCard, noteFor } from "@/components/home/home-note-card";
import { Check } from "@/components/icons";
import { updateHomeNoteAction } from "@/lib/actions/settings";
import {
  HOME_NOTE_MAX,
  HOME_NOTE_MAX_LINES,
  layoutNote,
  noteLength,
} from "@/lib/seasons";
import type { DictKey } from "@/lib/i18n";

const TIER_KEY: Record<0 | 1 | 2 | 3, DictKey> = {
  0: "note.tier0",
  1: "note.tier1",
  2: "note.tier2",
  3: "note.tier3",
};

/** Keep at most HOME_NOTE_MAX_LINES lines: the extra Enter is simply refused. */
function clampLines(next: string, prev: string): string {
  return next.split("\n").length > HOME_NOTE_MAX_LINES ? prev : next;
}

/**
 * One language's box: the text, a live count, and a fill bar that warms from
 * the brand colour to amber to red as the limit nears. The bar is a scaleX on
 * a fixed track — composited, so typing never relayouts the form.
 */
function NoteField({
  label,
  value,
  onChange,
  onFocus,
  dir,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onFocus: () => void;
  dir: "rtl" | "ltr";
}) {
  const n = noteLength(value);
  const ratio = Math.min(1, n / HOME_NOTE_MAX);
  const tone = ratio >= 0.95 ? "bg-red-500" : ratio >= 0.8 ? "bg-amber-500" : "bg-brand";
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between gap-2 text-xs font-bold text-ink-2">
        {label}
        <span
          dir="ltr"
          className={`tabular-nums ${ratio >= 0.95 ? "text-red-500" : ratio >= 0.8 ? "text-amber-600" : "text-ink-3"}`}
        >
          {n}/{HOME_NOTE_MAX}
        </span>
      </span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        dir={dir}
        rows={3}
        maxLength={HOME_NOTE_MAX}
        className="dash-input h-auto min-h-[5.5rem] resize-none py-2.5 leading-relaxed"
      />
      <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-surface-3">
        <span
          className={`block h-full origin-[left] rounded-full transition-transform duration-200 rtl:origin-[right] ${tone}`}
          style={{ transform: `scaleX(${ratio})` }}
        />
      </span>
    </label>
  );
}

/**
 * Write the home-page message. Used in place on the home page (the admin's
 * pen) and on Dashboard → Storefront; both save the same row.
 *
 * The preview IS the shoppers' card (HomeNoteCard), following whichever
 * language the admin last typed in, so there's no guessing how a length or a
 * line break will look.
 */
export function HomeNoteEditor({ onDone }: { onDone?: () => void }) {
  const { t, lang, siteSettings, patchSiteSettings } = useStore();
  const router = useRouter();
  const note = siteSettings.homeNote;

  const [ar, setAr] = useState(note.ar);
  const [en, setEn] = useState(note.en);
  // Opening the editor on an empty note is asking to add one: start it on.
  const [active, setActive] = useState(note.active || (!note.ar && !note.en));
  const [previewLang, setPreviewLang] = useState(lang);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  const preview = noteFor({ ar, en, active }, previewLang);
  const { tier } = layoutNote(preview.text);
  const dirty = ar !== note.ar || en !== note.en || active !== note.active;

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await updateHomeNoteAction({ ar, en, active });
      if (!res.ok) {
        setError(
          res.error === "migration_missing"
            ? t("dash.migrationSeasonal")
            : res.error === "note_empty"
              ? t("note.empty")
              : t("checkout.error"),
        );
        return;
      }
      // Shown at once, here and on the home page, without waiting for the
      // settings cache to come round.
      patchSiteSettings({ homeNote: res.note });
      setAr(res.note.ar);
      setEn(res.note.en);
      setSaved(true);
      setTimeout(() => setSaved(false), 1600);
      router.refresh();
      onDone?.();
    });
  }

  return (
    <div className="rounded-3xl border border-line-2 bg-surface p-4 card-shadow sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-sm font-extrabold text-ink">{t("note.title")}</h2>
        <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[10px] font-bold text-ink-3">
          {t("note.size")}: {t(TIER_KEY[tier])}
        </span>
      </div>

      {/* Live preview — the shoppers' card, with the season's dress if one is on. */}
      <div className="rounded-[1.6rem] bg-bg p-2 sm:p-3">
        <HomeNoteCard
          text={preview.text}
          dir={preview.dir}
          festive={siteSettings.season !== "none"}
          placeholder={t("note.previewEmpty")}
        />
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-ink-3">{t("note.hint")}</p>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <NoteField
          label={t("note.fieldAr")}
          value={ar}
          onChange={(v) => setAr((prev) => clampLines(v, prev))}
          onFocus={() => setPreviewLang("ar")}
          dir="rtl"
        />
        <NoteField
          label={t("note.fieldEn")}
          value={en}
          onChange={(v) => setEn((prev) => clampLines(v, prev))}
          onFocus={() => setPreviewLang("en")}
          dir="ltr"
        />
      </div>

      <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line-2 bg-surface-2/40 p-3">
        <span className="text-[13px] font-semibold text-ink">{t("note.show")}</span>
        <input
          type="checkbox"
          checked={active}
          onChange={(e) => setActive(e.target.checked)}
          className="h-5 w-5 shrink-0"
        />
      </label>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-500">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={pending || (!dirty && !saved)}
          className="tap cta inline-flex items-center gap-1.5 rounded-xl bg-brand px-5 py-2.5 text-xs font-bold text-white transition disabled:opacity-50"
        >
          {saved ? <Check size={14} /> : null}
          {pending ? "…" : saved ? t("note.saved") : t("note.save")}
        </button>
        {onDone && (
          <button
            type="button"
            onClick={onDone}
            disabled={pending}
            className="tap rounded-xl border border-line px-4 py-2.5 text-xs font-bold text-ink-2 transition hover:border-brand hover:text-brand"
          >
            {t("note.cancel")}
          </button>
        )}
      </div>
    </div>
  );
}
