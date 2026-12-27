/**
 * Sections: the shop's pages that can wear their own look and sound —
 * the home page, the special-orders page, and one page per category
 * (/section/<code>). Each can carry its own banner, its own falling shapes and
 * its own music, all set from Dashboard → Storefront (section_styles).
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
}

export const HOME_SECTION = "home";
export const SPECIAL_SECTION = "special";

/** The home page's two tracks: the opening one, then the one that carries on. */
export interface HomeMusic {
  intro: { url: string; title: string; active: boolean };
  music: { url: string; title: string; active: boolean };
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
  };
}

/** Which section a page is, or null for pages without a look of their own. */
export function sectionForPath(pathname: string): string | null {
  if (pathname === "/") return HOME_SECTION;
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
  code === HOME_SECTION ? "/" : code === SPECIAL_SECTION ? "/special" : `/section/${encodeURIComponent(code)}`;

/** What a product-type section sells, as an object: how its tile is drawn, and
 *  which custom product it can offer beside its own. */
export const SECTION_PIECE: Record<string, SpecialKind> = {
  stickers: "sticker",
  posters: "poster",
  brooches: "brooch",
  medals: "medal",
  "ps-keychains": "medal",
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
