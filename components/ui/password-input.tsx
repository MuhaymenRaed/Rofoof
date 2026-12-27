"use client";

import { useState, type ComponentProps } from "react";
import { useCatalog } from "@/components/providers/store-provider";
import { Eye, EyeOff } from "@/components/icons";

/** A password field with an eye, to check what was typed before sending it. */
export function PasswordInput(props: Omit<ComponentProps<"input">, "type" | "dir" | "className">) {
  const { t } = useCatalog();
  const [shown, setShown] = useState(false);
  return (
    // Left to right whatever the page: passwords are, and the eye then sits
    // past the end of the text instead of on top of its start.
    <div dir="ltr" className="relative">
      <input
        placeholder="••••••••"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        {...props}
        type={shown ? "text" : "password"}
        className="dash-input pe-12 text-start"
      />
      <button
        type="button"
        // Keeps the field focused, so a phone's keyboard stays up.
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setShown((s) => !s)}
        aria-label={t(shown ? "auth.hidePassword" : "auth.showPassword")}
        aria-pressed={shown}
        className="tap absolute inset-y-0 end-0 grid w-12 place-items-center rounded-xl text-ink-3 transition hover:text-brand"
      >
        {shown ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </div>
  );
}
