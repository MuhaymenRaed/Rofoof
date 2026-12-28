/**
 * Sections: the shop's pages that can wear their own look and sound —
 * the home page, the store, the special-orders page, and one page per category
 * (/section/<code>). Each can carry its own banner, its own falling shapes and
 * its own music, all set from Dashboard → Storefront (section_styles).
 *
 * A sub-section (Resident Evil, inside gaming) has no page of its own: it is the
 * section's page with one sub picked. Its look is a row like any other, under
 * subSection(code), and goes on over its section's: see withSub().
 */

import type { CategoryInfo, Product } from "./products";
import type { SpecialKind } from "./special";

export interface SectionStyle {
  code: string;
  titleAr: string;
  titleEn: string;
  taglineAr: string;
  taglineEn: string;
  /** the wide picture behind the banner's words */
  imageUrl: string;
  /** the section's own picture: its cover on the shelf and in its banner */
  coverUrl: string;
  /** off = this page has no falling shapes at all, the season's included */
  particlesActive: boolean;
  /** the admin's own shapes; empty = the season's, when a season is on */
  particleImages: string[];
  musicActive: boolean;
  musicUrl: string;
  musicTitle: string;
  musicLoop: boolean;
  /** the home page only: a short track played once, when the site opens */
  introActive: boolean;
  introUrl: string;
  introTitle: string;
  /** how loud each plays, MIN_VOLUME to 100 */
  musicVolume: number;
  introVolume: number;
}

export const HOME_SECTION = "home";
export const STORE_SECTION = "store";
export const SPECIAL_SECTION = "special";

/** The row a sub-section's look is kept under. */
export const subSection = (code: string) => `sub--${code}`;

/** How loud a track plays until the admin says otherwise. */
export const DEFAULT_VOLUME = 60;
export const MIN_VOLUME = 5;

/** The shop's two tracks: the opening one, then the one that carries on. */
export interface HomeMusic {
  intro: { url: string; title: string; active: boolean; volume: number };
  music: { url: string; title: string; active: boolean; volume: number };
}

/** Same rule as the table's CHECK, so a bad code is refused before the DB. */
export const SECTION_CODE_RE = /^[a-z0-9][a-z0-9_-]{0,59}$/;

export const MAX_PARTICLE_IMAGES = 8;
/** 12 MB: a few minutes of music at a sensible bitrate, and no more. */
export const MAX_AUDIO_BYTES = 12 * 1024 * 1024;

export function emptySectionStyle(code: string): SectionStyle {
  return {
    code,
    titleAr: "",
    titleEn: "",
    taglineAr: "",
    taglineEn: "",
    imageUrl: "",
    coverUrl: "",
    particlesActive: true,
    particleImages: [],
    musicActive: false,
    musicUrl: "",
    musicTitle: "",
    musicLoop: false,
    introActive: false,
    introUrl: "",
    introTitle: "",
    musicVolume: DEFAULT_VOLUME,
    introVolume: DEFAULT_VOLUME,
  };
}

/**
 * How a section looks and sounds with one of its subs open: the sub's own
 * shapes, music and picture where it has them, the section's where it doesn't.
 * Its words are its own. Switching a sub's shapes off means none on it, the
 * section's included.
 */
export function withSub(section: SectionStyle, sub: SectionStyle): SectionStyle {
  const ownShapes = sub.particleImages.length > 0;
  const ownMusic = sub.musicActive && sub.musicUrl !== "";
  return {
    ...section,
    code: sub.code,
    titleAr: sub.titleAr,
    titleEn: sub.titleEn,
    taglineAr: sub.taglineAr,
    taglineEn: sub.taglineEn,
    imageUrl: sub.imageUrl || section.imageUrl,
    coverUrl: sub.coverUrl || section.coverUrl,
    particlesActive: sub.particlesActive && (ownShapes || section.particlesActive),
    particleImages: ownShapes ? sub.particleImages : section.particleImages,
    ...(ownMusic
      ? {
          musicActive: true,
          musicUrl: sub.musicUrl,
          musicTitle: sub.musicTitle,
          musicLoop: sub.musicLoop,
          musicVolume: sub.musicVolume,
        }
      : {}),
  };
}

/** A page's look with the sections it has open on top, outermost first. */
export function layeredStyle(
  styles: Record<string, SectionStyle>,
  code: string | null,
  open: readonly string[] = [],
): SectionStyle | undefined {
  if (!code) return undefined;
  // One without a look of its own still goes on top: its words aren't the section's.
  return open.reduce<SectionStyle | undefined>(
    (style, c) => withSub(style ?? emptySectionStyle(code), styles[c] ?? emptySectionStyle(c)),
    styles[code],
  );
}

/** Which section a page is, or null for pages without a look of their own. */
export function sectionForPath(pathname: string): string | null {
  if (pathname === "/") return HOME_SECTION;
  if (pathname === "/store") return STORE_SECTION;
  if (pathname === "/special") return SPECIAL_SECTION;
  const m = /^\/section\/([^/]+)\/?$/.exec(pathname);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]);
  } catch {
    return m[1];
  }
}

export const sectionHref = (code: string) =>
  code === HOME_SECTION
    ? "/"
    : code === STORE_SECTION || code === SPECIAL_SECTION
      ? `/${code}`
      : `/section/${encodeURIComponent(code)}`;

/** What a product-type section sells, as an object: how its tile is drawn, and
 *  which custom product it can offer beside its own. */
export const SECTION_PIECE: Record<string, SpecialKind> = {
  stickers: "sticker",
  posters: "poster",
  brooches: "brooch",
  medals: "medal",
  "ps-keychains": "disc",
};

export const inSection = (p: Pick<Product, "category" | "categories">, code: string) =>
  p.categories.includes(code) || p.category === code;

export interface SectionCover {
  code: string;
  image: string;
  /** how many products the section has */
  count: number;
}

/**
 * A picture for each section that has products, taken from the products
 * themselves: the best one that no earlier section is already showing, so the
 * shelf isn't the same best seller five times. `ranked` is best first.
 */
export function sectionCovers(categories: CategoryInfo[], ranked: Product[]): SectionCover[] {
  const used = new Set<string>();
  return categories.flatMap(({ code }) => {
    const inside = ranked.filter((p) => inSection(p, code));
    const pictures = inside.flatMap((p) => (p.image ? [p.image] : []));
    if (pictures.length === 0) return [];
    const image = pictures.find((src) => !used.has(src)) ?? pictures[0];
    used.add(image);
    return [{ code, image, count: inside.length }];
  });
}
