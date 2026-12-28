"use client";

import { useState } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { HomeNoteEditor } from "@/components/home/home-note-editor";
import { HomeNoteCard, noteFor } from "@/components/home/home-note-card";
import { Pen, Plus } from "@/components/icons";
import { noteStyle } from "@/lib/seasons";

/**
 * The home page's note slot.
 *
 * Shoppers see the card when the admin has switched it on, and nothing
 * otherwise. Admins also get a pen on the card that turns it into its editor
 * right where it sits — and, while there is no note, a dashed "add a message"
 * slot in its place, so the feature is discoverable from the page it changes.
 */
export function HomeNote() {
  const { t, lang, siteSettings } = useCatalog();
  const { isAdmin, ready } = useAuth();
  const [editing, setEditing] = useState(false);

  const admin = ready && isAdmin;
  const note = siteSettings.homeNote;
  const { text, dir } = noteFor(note, lang);
  const visible = note.active && !!text;

  if (admin && editing) {
    return (
      <section className="mt-6 animate-settle">
        <HomeNoteEditor onDone={() => setEditing(false)} />
      </section>
    );
  }

  if (!visible) {
    if (!admin) return null;
    return (
      <section className="mt-6">
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="tap tap-soft flex w-full items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-line px-5 py-5 text-start text-ink-3 transition hover:border-brand hover:text-brand"
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Plus size={18} />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-extrabold">{t("note.add")}</span>
            <span className="mt-0.5 block text-[11px] font-semibold opacity-80">{t("note.addHint")}</span>
          </span>
        </button>
      </section>
    );
  }

  return (
    <section className="reveal mt-6">
      <HomeNoteCard
        text={text}
        dir={dir}
        look={noteStyle(note, siteSettings.season)}
        actions={
          admin ? (
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label={t("note.edit")}
              title={t("note.edit")}
              className="tap absolute end-3 top-3.5 grid h-9 w-9 place-items-center rounded-xl border border-line-2 bg-surface/90 text-ink-2 card-shadow transition hover:border-brand hover:text-brand"
            >
              <Pen size={16} />
            </button>
          ) : null
        }
      />
    </section>
  );
}
