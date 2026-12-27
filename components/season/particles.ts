import type { ParticleKind } from "@/lib/seasons";

/**
 * How much motion this device gets.
 *
 *   off  — the visitor asked their OS for reduced motion: no particles at all.
 *   low  — a weak phone (the head script's lite mark) or a mid-range one
 *          (≤ 4 cores AND ≤ 4 GB): about half the particles.
 *   full — everything else.
 *
 * Read on the client only, after mount.
 */
export type FxTier = "off" | "low" | "full";

export function readFxTier(): FxTier {
  if (typeof window === "undefined") return "off";
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return "off";
  if (document.documentElement.getAttribute("data-fx") === "lite") return "low";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 8;
  const memory = nav.deviceMemory ?? 8;
  return cores <= 4 && memory <= 4 ? "low" : "full";
}

/** Where the particles fall, which sets how many, how big, and how fast. */
export type FieldRole = "page" | "hero" | "intro";

/**
 * Particle counts by role and tier, for narrow / medium / wide screens.
 * Every particle is one composited layer, so these are the whole budget.
 */
const COUNTS: Record<FieldRole, Record<Exclude<FxTier, "off">, [number, number, number]>> = {
  page: { full: [10, 14, 20], low: [6, 8, 10] },
  hero: { full: [6, 8, 10], low: [4, 4, 5] },
  intro: { full: [18, 26, 36], low: [10, 14, 18] },
};

/* --------------------------- flurry first, then snow ----------------------
 * The welcome flurry and the calm snow never run at the same time. The flurry
 * already fills the screen, and both together meant twice the layers for the
 * browser to lay out on every frame of the page's busiest seconds — while it
 * is still loading. So the snow waits: SeasonIntro holds it from the moment
 * it knows it will play until its last flake lands, and the snow fades in
 * after.
 * ------------------------------------------------------------------------ */
let introHolds = 0;
const afterIntroQueue = new Set<() => void>();

/** Called by the flurry while it is pending or playing. Returns the release. */
export function holdAmbient(): () => void {
  introHolds++;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    introHolds--;
    if (introHolds > 0) return;
    const queued = [...afterIntroQueue];
    afterIntroQueue.clear();
    for (const fn of queued) fn();
  };
}

/** Run `fn` now, or once no flurry is holding the snow. Returns a cancel. */
export function afterIntro(fn: () => void): () => void {
  if (introHolds === 0) {
    fn();
    return () => {};
  }
  afterIntroQueue.add(fn);
  return () => afterIntroQueue.delete(fn);
}

export function particleCount(role: FieldRole, tier: Exclude<FxTier, "off">, width: number): number {
  const [narrow, medium, wide] = COUNTS[role][tier];
  return width < 640 ? narrow : width < 1024 ? medium : wide;
}

const CANDY: ReadonlySet<ParticleKind> = new Set(["cane", "peppermint", "candy"]);
export const isCandy = (k: ParticleKind) => CANDY.has(k);
/** Shapes with their own colours: they don't glint, and they turn less. */
export const isSolid = (k: ParticleKind) => k === "image" || CANDY.has(k);

/**
 * One particle, as plain numbers. Rendered once (position and size), then
 * moved entirely by animateParticles().
 */
export interface Particle {
  kind: ParticleKind;
  /** the admin's PNG, for kind "image" */
  src?: string;
  /** alternate snow colour */
  alt: boolean;
  /** inline-start position, % of the field's width */
  x: number;
  /** px */
  size: number;
  /** one fall, top to bottom, ms */
  fall: number;
  /** ms; negative = already part-way down when the field appears */
  delay: number;
  /** sideways travel over one fall, px */
  drift: number;
  /** turn over one fall, deg — slow and one-way, like a real flake */
  spin: number;
  /** the side-to-side flutter: distance px, tilt deg, full period ms, start phase rad */
  sway: number;
  tilt: number;
  swayT: number;
  swayPhase: number;
  opacity: number;
  /** glint period, ms (snow only) */
  twinkleT: number;
  twinkleDelay: number;
}

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const sign = () => (Math.random() < 0.5 ? -1 : 1);
const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Size in px by kind and role. Sparkles and dots are accents, kept small. */
function sizeFor(kind: ParticleKind, role: FieldRole): number {
  const big = role === "intro";
  switch (kind) {
    // The admin's own shapes. Drawn a little larger than snow, because a tiny
    // logo or pumpkin is only a smudge — still small enough to stay background.
    case "image":
      return big ? rand(24, 40) : role === "hero" ? rand(14, 22) : rand(16, 26);
    case "sparkle":
      return big ? rand(10, 16) : rand(6, 10);
    case "dot":
      return big ? rand(6, 10) : rand(3, 6);
    case "cane":
      return rand(24, 32);
    case "peppermint":
    case "candy":
      return rand(18, 24);
    default:
      return big ? rand(13, 21) : role === "hero" ? rand(9, 15) : rand(10, 18);
  }
}

/**
 * A field's worth of particles. Random once, at mount; from then on the
 * compositor owns them and no script touches them again.
 */
export function makeParticles(
  shapes: { kinds: ParticleKind[] } | { images: string[] },
  count: number,
  role: FieldRole,
): Particle[] {
  const out: Particle[] = [];
  for (let i = 0; i < count; i++) {
    const src = "images" in shapes ? pick(shapes.images) : undefined;
    const kind: ParticleKind = "images" in shapes ? "image" : pick(shapes.kinds);
    const candy = isSolid(kind);
    const size = sizeFor(kind, role);
    // Spread across the width in even lanes with jitter, so the snow never
    // clumps on one side the way pure randomness sometimes does.
    const lane = (i + Math.random()) / count;
    const x = Math.min(96, Math.max(0, lane * 100 + rand(-3, 3)));

    let fall: number;
    let delay: number;
    let drift: number;
    let spin: number;
    let opacity: number;
    if (role === "intro") {
      // Unhurried: a flurry you watch settle, not a shower that rushes past.
      fall = rand(5200, 7800);
      // It builds over its first two seconds instead of landing at once.
      delay = rand(0, 1900);
      drift = rand(-50, 50);
      spin = candy ? rand(20, 70) * sign() : rand(60, 200) * sign();
      opacity = candy ? 1 : rand(0.8, 1);
    } else {
      // Bigger flakes are nearer, so they fall a little faster — the cheapest
      // depth cue there is.
      const near = (size - 3) / 15;
      fall = role === "hero" ? rand(10000, 16000) : rand(16000, 28000) - near * 4000;
      // Negative: each flake starts part-way down, so the field is already full
      // the moment it fades in rather than filling from the top.
      delay = -rand(0, fall);
      drift = rand(-40, 40);
      spin = rand(40, 160) * sign();
      opacity =
        kind === "sparkle" ? rand(0.6, 0.95) : kind === "image" ? rand(0.7, 0.95) : rand(0.45, 0.85);
    }
    const swayT = rand(2600, 5200);
    const twinkleT = rand(2600, 5600);

    out.push({
      kind,
      ...(src ? { src } : {}),
      alt: Math.random() < 0.3,
      x,
      size,
      fall,
      delay,
      drift,
      spin,
      sway: rand(6, role === "intro" ? 20 : 15),
      tilt: rand(6, candy ? 22 : 16),
      swayT,
      swayPhase: rand(0, Math.PI * 2),
      opacity,
      twinkleT,
      twinkleDelay: -rand(0, twinkleT),
    });
  }
  return out;
}

/** When the last particle of a one-shot field has finished falling, in ms. */
export function fieldDuration(particles: Particle[]): number {
  let end = 0;
  for (const p of particles) end = Math.max(end, p.fall + Math.max(0, p.delay));
  return Math.ceil(end);
}

/**
 * One flake's whole flight as keyframes: straight down at a steady speed, a
 * slow one-way turn, and the flutter — a sine sway with a matching tilt —
 * sampled into the same transform.
 *
 * Folding the flutter in is what makes it ONE layer per flake. It used to be a
 * second, nested animated element, and every animated element is a layer the
 * browser re-lays-out on every frame it renders for any other reason (the page
 * still loading, a countdown ticking). Sampling, rather than one keyframe per
 * swing with an ease, keeps the fall itself linear: an eased swing would have
 * made every flake stop dead in mid-air at each end of it. Six samples a swing
 * is smooth at these distances.
 */
function flightKeyframes(p: Particle, distance: number, intro: boolean): Keyframe[] {
  const halfSwings = Math.max(1, p.fall / (p.swayT / 2));
  const steps = Math.min(160, Math.max(12, Math.round(halfSwings * 6)));
  const frames: Keyframe[] = [];
  for (let k = 0; k <= steps; k++) {
    const f = k / steps;
    const s = Math.sin(p.swayPhase + Math.PI * halfSwings * f);
    const x = p.drift * f + p.sway * s;
    const y = distance * f;
    const r = p.spin * f + p.tilt * s;
    // The flurry's pieces grow in as they appear, over the first 15%.
    const scale = intro ? ` scale(${(0.6 + 0.4 * Math.min(1, f / 0.15)).toFixed(3)})` : "";
    frames.push({
      offset: f,
      transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0px) rotate(${r.toFixed(1)}deg)${scale}`,
    });
  }
  return frames;
}

/**
 * Set every particle of a rendered field in motion.
 *
 * WHY THE WEB ANIMATIONS API AND NOT CSS @keyframes: each particle needs its
 * own distance, drift and spin. In CSS that means custom properties inside the
 * keyframes (and container units for "the height of the field"), and a browser
 * that can't resolve those up front runs the animation on the main thread —
 * Safari in particular. Traced on a throttled phone, that was a style recalc
 * and a repaint of the whole document on every frame of the flurry. Here every
 * keyframe is a plain pixel value, measured once, so the browser hands each
 * animation to the compositor: with the snow falling and nothing else
 * happening, the page renders no main-thread frames at all.
 *
 * One element per flake, two animations on it: `transform` for the flight and
 * `opacity` for the glint (or, in the flurry, the fade in and out). Returns
 * the animations so the caller can cancel or pause them.
 */
export function animateParticles(
  field: HTMLElement,
  particles: Particle[],
  role: FieldRole,
): Animation[] {
  const height = field.clientHeight;
  const intro = role === "intro";
  const anims: Animation[] = [];
  const nodes = field.querySelectorAll<HTMLElement>(":scope > .season-p");

  nodes.forEach((el, i) => {
    const p = particles[i];
    if (!p) return;
    // Far enough to leave the field completely: it starts 2× its size above.
    const distance = height + p.size * 4;
    const flight = flightKeyframes(p, distance, intro);

    if (intro) {
      const timing: KeyframeAnimationOptions = {
        duration: p.fall,
        delay: p.delay,
        easing: "cubic-bezier(0.3, 0.1, 0.55, 1)",
        fill: "backwards",
      };
      anims.push(el.animate(flight, timing));
      anims.push(
        el.animate(
          [
            { opacity: 0, offset: 0 },
            { opacity: p.opacity, offset: 0.08 },
            { opacity: p.opacity, offset: 0.8 },
            { opacity: 0, offset: 1 },
          ],
          timing,
        ),
      );
      return;
    }

    anims.push(
      el.animate(flight, { duration: p.fall, delay: p.delay, iterations: Infinity, easing: "linear" }),
    );
    if (isSolid(p.kind)) {
      // Sweets and the admin's own shapes keep their colours and don't
      // flicker — a twinkling candy cane is a faulty one.
      el.style.opacity = String(p.kind === "image" ? p.opacity : 1);
    } else {
      const o = p.opacity;
      anims.push(
        el.animate([{ opacity: o }, { opacity: o * 0.4 }, { opacity: o }], {
          duration: p.twinkleT,
          delay: p.twinkleDelay,
          iterations: Infinity,
          easing: "ease-in-out",
        }),
      );
    }
  });

  return anims;
}
