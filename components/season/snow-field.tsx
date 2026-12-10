"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useCatalog } from "@/components/providers/store-provider";
import { SeasonSprites, spriteId } from "@/components/season/season-sprites";
import {
  afterIntro,
  animateParticles,
  fieldDuration,
  holdAmbient,
  isCandy,
  makeParticles,
  particleCount,
  readFxTier,
  whenIdle,
  type FieldRole,
  type Particle,
} from "@/components/season/particles";
import { seasonDef, type ActiveSeasonId } from "@/lib/seasons";

/**
 * One particle: placed and sized here, moved only by animateParticles(). One
 * element, so one layer — the flutter is part of its flight, not a second
 * animated element inside it.
 */
function ParticleSpan({ p }: { p: Particle }) {
  const tone = isCandy(p.kind) ? "season-p--candy" : p.alt ? "season-p--alt" : "";
  return (
    <span
      className={`season-p ${tone}`}
      style={{
        insetInlineStart: `${p.x.toFixed(2)}%`,
        width: `${p.size.toFixed(1)}px`,
        height: `${p.size.toFixed(1)}px`,
        // Fully above its field, so it falls INTO view.
        marginTop: `${(-p.size * 2).toFixed(1)}px`,
      }}
    >
      <svg>
        <use href={`#${spriteId(p.kind)}`} />
      </svg>
    </span>
  );
}

/**
 * Particles for the season that is on, built once the page is idle and sized
 * to this device. Null while there is nothing to show: no season, reduced
 * motion, or not mounted yet (nothing renders on the server — the snow is
 * random per visit, and the page's first paint has better things to do).
 */
function useSeasonParticles(role: Exclude<FieldRole, "intro">): Particle[] | null {
  const { siteSettings } = useCatalog();
  const def = seasonDef(siteSettings.season);
  const [built, setBuilt] = useState<{ id: ActiveSeasonId; particles: Particle[] } | null>(null);

  useEffect(() => {
    if (!def) return;
    let cancelWait = () => {};
    const cancelIdle = whenIdle(() => {
      const tier = readFxTier();
      if (tier === "off") return;
      // Not while the welcome flurry is playing — see holdAmbient().
      cancelWait = afterIntro(() =>
        setBuilt({
          id: def.id,
          particles: makeParticles(def.ambient, particleCount(role, tier, window.innerWidth), role),
        }),
      );
    });
    return () => {
      cancelIdle();
      cancelWait();
    };
  }, [def, role]);

  // Switched off (or to another season) since the field was built.
  if (!def || !built || built.id !== def.id) return null;
  return built.particles;
}

/**
 * The calm drift of snow.
 *
 * `role="page"` is the layer behind every storefront page (mounted once, by
 * SeasonLayer). It stops short of the sticky header and of the phone's tab
 * bar (see .season-field in globals.css): both are frosted glass, and glass
 * has to be re-blurred on every frame that anything moves behind it — snow
 * drifting under them would keep the GPU blurring all day for flakes no one
 * can see through the frost anyway.
 *
 * `role="hero"` sits inside a card, behind its text: give the parent
 * `relative isolate` and put this first. It pauses (and fades) while any of it
 * is under the header — the same glass — or off screen.
 */
export function SnowField({ role }: { role: Exclude<FieldRole, "intro"> }) {
  const particles = useSeasonParticles(role);
  const fieldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = fieldRef.current;
    if (!field || !particles) return;

    let anims = animateParticles(field, particles, role);
    let paused = false;
    const setPaused = (next: boolean) => {
      if (next === paused) return;
      paused = next;
      field.toggleAttribute("data-paused", next);
      for (const a of anims) {
        if (next) a.pause();
        else a.play();
      }
    };

    // A real change of height (a phone turned sideways) re-measures the fall.
    // The address bar sliding away changes it by a few percent and is ignored:
    // restarting fifty animations for it would be a visible jump mid-scroll.
    let lastHeight = field.clientHeight;
    const ro = new ResizeObserver(() => {
      const h = field.clientHeight;
      if (Math.abs(h - lastHeight) < Math.max(80, lastHeight * 0.2)) return;
      lastHeight = h;
      for (const a of anims) a.cancel();
      anims = animateParticles(field, particles, role);
      if (paused) for (const a of anims) a.pause();
    });
    ro.observe(field);

    let io: IntersectionObserver | undefined;
    if (role === "hero") {
      // The header (and the ticker above it) is 6rem tall at the top of the
      // page; anything above that line is behind the glass. While the page is
      // scrolling the glass re-blurs anyway, so the snow only stops once most
      // of the card has gone under it — not at the first nudge of a thumb.
      const top = parseFloat(getComputedStyle(document.documentElement).fontSize) * 6;
      io = new IntersectionObserver(
        ([entry]) => setPaused(entry.intersectionRatio < 0.6),
        { rootMargin: `-${Math.round(top)}px 0px 0px 0px`, threshold: [0, 0.6] },
      );
      io.observe(field);
    }

    return () => {
      ro.disconnect();
      io?.disconnect();
      for (const a of anims) a.cancel();
    };
  }, [particles, role]);

  if (!particles) return null;
  return (
    <div
      ref={fieldRef}
      aria-hidden="true"
      className={`season-field ${role === "hero" ? "season-field--local" : "season-field--page"}`}
    >
      {particles.map((p, i) => (
        <ParticleSpan key={i} p={p} />
      ))}
    </div>
  );
}

/**
 * The site-wide seasonal layer, mounted once in the root layout.
 *
 * The sprite sheet is always there while a season is on (the hero, the
 * welcome flurry and the dashboard preview all draw from it). The page layer
 * is skipped on the dashboard: it is a work screen with long lists, and the
 * admin sees the effect on the shop itself.
 */
export function SeasonLayer() {
  const { siteSettings } = useCatalog();
  const pathname = usePathname();
  if (siteSettings.season === "none") return null;
  const onDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  return (
    <>
      <SeasonSprites />
      {!onDashboard && <SnowField role="page" />}
    </>
  );
}

const introKey = (id: ActiveSeasonId) => `rofoof.seasonIntro.${id}`;

/**
 * The welcome flurry: snow and sweets tumbling over the home page for a few
 * seconds, once per visit.
 *
 * "Per visit" is per browser session (sessionStorage): every time someone
 * opens the shop they get it once on the home page, and coming back to the
 * home page from the store in the same visit doesn't replay it.
 *
 * It waits for the tab to be visible and the page to be idle, so a shopper who
 * opened the shop in a background tab sees it when they arrive, and nobody's
 * first second is spent animating instead of loading.
 *
 * `replay` (a number that changes) plays it again regardless — the dashboard's
 * preview button.
 */
export function SeasonIntro({ replay = 0 }: { replay?: number }) {
  const { siteSettings } = useCatalog();
  const def = seasonDef(siteSettings.season);
  const [run, setRun] = useState<{ key: number; id: ActiveSeasonId; particles: Particle[] } | null>(
    null,
  );
  const fieldRef = useRef<HTMLDivElement>(null);
  // Held from the moment the flurry knows it will play until its last flake
  // lands, so the calm snow waits for it instead of running alongside.
  const releaseRef = useRef<(() => void) | null>(null);
  const release = useCallback(() => {
    releaseRef.current?.();
    releaseRef.current = null;
  }, []);

  useEffect(() => {
    if (!def) return;
    if (!replay) {
      try {
        if (sessionStorage.getItem(introKey(def.id))) return;
      } catch {
        // Storage blocked (private mode on some browsers): play it, every time.
      }
    }
    // Synchronously, in this effect: the snow fields schedule themselves for
    // when the page is idle, which is always after this has run.
    release();
    releaseRef.current = holdAmbient();

    let cancelIdle = () => {};
    const start = () => {
      cancelIdle = whenIdle(() => {
        const tier = readFxTier();
        if (tier === "off") {
          release();
          return;
        }
        try {
          sessionStorage.setItem(introKey(def.id), "1");
        } catch {}
        const particles = makeParticles(
          def.intro,
          particleCount("intro", tier, window.innerWidth),
          "intro",
        );
        setRun({ key: Date.now(), id: def.id, particles });
      }, 900);
    };

    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", onVisible);
      start();
    };
    if (document.visibilityState === "visible") start();
    else document.addEventListener("visibilitychange", onVisible);

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      cancelIdle();
      // Leaving the page (or the season switching off) before the flurry ends
      // must not leave the snow waiting for it forever.
      release();
    };
  }, [def, replay, release]);

  // Set the flurry going once it is in the DOM, and take it away when the last
  // flake has landed.
  useEffect(() => {
    const field = fieldRef.current;
    if (!field || !run) return;
    const anims = animateParticles(field, run.particles, "intro");
    const done = window.setTimeout(() => {
      setRun(null);
      release();
    }, fieldDuration(run.particles) + 300);
    return () => {
      window.clearTimeout(done);
      for (const a of anims) a.cancel();
    };
  }, [run, release]);

  if (!def || !run || run.id !== def.id) return null;
  return (
    <div key={run.key} ref={fieldRef} aria-hidden="true" className="season-intro">
      {run.particles.map((p, i) => (
        <ParticleSpan key={i} p={p} />
      ))}
    </div>
  );
}
