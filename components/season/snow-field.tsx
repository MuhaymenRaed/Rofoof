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
  type FieldRole,
  type Particle,
} from "@/components/season/particles";
import { seasonDef, type ParticleKind } from "@/lib/seasons";
import { usePageStyle } from "@/lib/hooks/use-page-style";
import type { SectionStyle } from "@/lib/sections";
import { whenIdle } from "@/lib/when-idle";

/**
 * What falls on a page.
 *
 * A section with the admin's own shapes uses those; otherwise the season's
 * shapes fall, when a season is on. A section whose falling shapes are switched
 * off has none — the season's included, because "off" is an answer, not a gap.
 */
export type Look =
  | { key: string; kinds: ParticleKind[]; introKinds: ParticleKind[] }
  | { key: string; images: string[] };

export function lookFor(
  style: SectionStyle | undefined,
  season: Parameters<typeof seasonDef>[0],
): Look | null {
  if (style && !style.particlesActive) return null;
  if (style && style.particleImages.length > 0) {
    return { key: `images:${style.particleImages.join("|")}`, images: style.particleImages };
  }
  const def = seasonDef(season);
  return def ? { key: `season:${def.id}`, kinds: def.ambient, introKinds: def.intro } : null;
}

/**
 * What falls on the page being viewed, its open sub-section included. The same
 * object for as long as the same shapes fall: moving to a page (or a sub) that
 * shares them leaves the fall alone instead of starting it over.
 */
function usePageLook(): Look | null {
  const { siteSettings } = useCatalog();
  const next = lookFor(usePageStyle(), siteSettings.season);
  const [look, setLook] = useState(next);
  if (look?.key === next?.key) return look;
  setLook(next);
  return next;
}

const shapesOf = (look: Look, intro: boolean) =>
  "images" in look ? { images: look.images } : { kinds: intro ? look.introKinds : look.kinds };

/**
 * Decode a look's PNGs before anything falls. An image that arrives mid-fall
 * would pop in out of nowhere; one that never arrives is dropped, and if none
 * do, nothing falls — decoration is never worth an error on screen.
 */
async function ready(look: Look): Promise<Look | null> {
  if (!("images" in look)) return look;
  const ok = await Promise.all(
    look.images.map(async (src) => {
      const img = new Image();
      img.src = src;
      try {
        await img.decode();
        return src;
      } catch {
        return null;
      }
    }),
  );
  const images = ok.filter((s): s is string => s !== null);
  return images.length > 0 ? { ...look, images } : null;
}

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
      {p.src ? (
        // Decoded in ready() before it renders, and purely decorative: none of
        // RetryImage's retries or its offline notice belong on a snowflake.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={p.src} alt="" draggable={false} decoding="async" className="h-full w-full object-contain" />
      ) : (
        <svg>
          <use href={`#${spriteId(p.kind)}`} />
        </svg>
      )}
    </span>
  );
}

/**
 * Particles for a look, built once the page is idle and sized to this device.
 * Null while there is nothing to show: no look, reduced motion, or not mounted
 * yet (nothing renders on the server — the snow is random per visit, and the
 * page's first paint has better things to do).
 */
function useParticles(look: Look | null, role: Exclude<FieldRole, "intro">): Particle[] | null {
  const [built, setBuilt] = useState<{ key: string; particles: Particle[] } | null>(null);

  useEffect(() => {
    if (!look) return;
    let gone = false;
    let cancelWait = () => {};
    const cancelIdle = whenIdle(() => {
      const tier = readFxTier();
      if (tier === "off") return;
      // Not while the welcome flurry is playing — see holdAmbient().
      cancelWait = afterIntro(async () => {
        const loaded = await ready(look);
        if (gone || !loaded) return;
        setBuilt({
          key: look.key,
          particles: makeParticles(shapesOf(loaded, false), particleCount(role, tier, window.innerWidth), role),
        });
      });
    });
    return () => {
      gone = true;
      cancelIdle();
      cancelWait();
    };
  }, [look, role]);

  // Switched off (or changed) since the field was built.
  if (!look || !built || built.key !== look.key) return null;
  return built.particles;
}

/**
 * The calm drift behind a page or inside a card.
 *
 * `role="page"` is the layer behind every storefront page (mounted once, by
 * SeasonLayer). It stops short of the sticky header and of the phone's tab
 * bar (see .season-field in globals.css): both are frosted glass, and glass
 * has to be re-blurred on every frame that anything moves behind it — snow
 * drifting under them would keep the GPU blurring all day for flakes no one
 * can see through the frost anyway.
 *
 * `role="hero"` sits inside a card, behind its text: give the parent
 * `relative isolate` and put this first. It pauses (and fades) while most of
 * it is under the header — the same glass — or off screen.
 *
 * `look` overrides the page's own look, for the dashboard's previews.
 */
export function SnowField({ role, look: override }: { role: Exclude<FieldRole, "intro">; look?: Look | null }) {
  const pageLook = usePageLook();
  const look = override === undefined ? pageLook : override;
  const particles = useParticles(look, role);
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
 * The site-wide falling layer, mounted once in the root layout.
 *
 * The sprite sheet is there while a season is on (the hero, the welcome flurry
 * and the dashboard previews all draw from it). The page layer is skipped on
 * the dashboard: it is a work screen with long lists, and the admin sees the
 * effect on the shop itself.
 */
export function SeasonLayer() {
  const { siteSettings } = useCatalog();
  const pathname = usePathname();
  const onDashboard = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  return (
    <>
      {siteSettings.season !== "none" && <SeasonSprites />}
      {!onDashboard && (
        <>
          {/* First, so it can hold the drift before the drift schedules itself. */}
          <SeasonIntro />
          <SnowField role="page" />
        </>
      )}
    </>
  );
}

/**
 * The welcome flurry: shapes tumbling over a page for a few seconds, once per
 * visit.
 *
 * "Per visit" is per browser session (sessionStorage), per set of shapes: every
 * time someone opens the shop they get the home page's flurry once, and each
 * section or sub-section with shapes of its own greets them once too. Coming
 * back within the same visit doesn't replay it. A section without its own shapes
 * has no flurry — the season already greeted them at the door.
 *
 * It waits for the tab to be visible and the page to be idle, so a shopper who
 * opened the shop in a background tab sees it when they arrive, and nobody's
 * first second is spent animating instead of loading.
 *
 * `replay` (a number that changes) plays it again regardless, and `look`
 * overrides what falls — the dashboard's previews use both.
 */
export function SeasonIntro({ replay = 0, look: override }: { replay?: number; look?: Look | null }) {
  const pageLook = usePageLook();
  const pathname = usePathname();
  const look = override === undefined ? pageLook : override;
  const [run, setRun] = useState<{ id: number; key: string; particles: Particle[] } | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  // Held from the moment the flurry knows it will play until its last flake
  // lands, so the calm drift waits for it instead of running alongside.
  const releaseRef = useRef<(() => void) | null>(null);
  const release = useCallback(() => {
    releaseRef.current?.();
    releaseRef.current = null;
  }, []);

  useEffect(() => {
    if (!look) return;
    // The season greets people on the home page only; a section's own shapes
    // greet them on that section's page.
    const playsHere = "images" in look || pathname === "/" || override !== undefined;
    if (!playsHere) return;
    const seenKey = `rofoof.flurry.${look.key}`;
    if (!replay) {
      try {
        if (sessionStorage.getItem(seenKey)) return;
      } catch {
        // Storage blocked (private mode on some browsers): play it, every time.
      }
    }
    // Synchronously, in this effect: the drift schedules itself for when the
    // page is idle, which is always after this has run.
    release();
    releaseRef.current = holdAmbient();

    let gone = false;
    let cancelIdle = () => {};
    const start = () => {
      cancelIdle = whenIdle(async () => {
        const tier = readFxTier();
        const loaded = tier === "off" ? null : await ready(look);
        if (gone) return;
        if (tier === "off" || !loaded) {
          release();
          return;
        }
        try {
          sessionStorage.setItem(seenKey, "1");
        } catch {}
        const particles = makeParticles(shapesOf(loaded, true), particleCount("intro", tier, window.innerWidth), "intro");
        setRun({ id: Date.now(), key: look.key, particles });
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
      gone = true;
      document.removeEventListener("visibilitychange", onVisible);
      cancelIdle();
      // Leaving the page (or the look being switched off) before the flurry
      // ends must not leave the drift waiting for it forever.
      release();
    };
  }, [look, replay, override, pathname, release]);

  // Set the flurry going once it is in the DOM, and take it away when the last
  // shape has landed.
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

  if (!look || !run || run.key !== look.key) return null;
  return (
    <div key={run.id} ref={fieldRef} aria-hidden="true" className="season-intro">
      {run.particles.map((p, i) => (
        <ParticleSpan key={i} p={p} />
      ))}
    </div>
  );
}
