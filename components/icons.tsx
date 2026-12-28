import type { SVGProps } from "react";

/**
 * Lightweight stroke-icon set (Tabler/Lucide style) so the project stays
 * dependency-free. All icons inherit `currentColor` and a 1.75 stroke.
 */
type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Base({ size = 20, children, ...props }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {children}
    </svg>
  );
}

/** Rosette / pin — the brooch mark. */
export const Award = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="9" r="5.5" />
    <path d="M8.7 13.5 7 21l5-2.6L17 21l-1.7-7.5" />
  </Base>
);

/** Lightning — flash sales. */
export const Zap = (p: IconProps) => (
  <Base {...p}>
    <path d="M13 2 4.5 13.5h6L11 22l8.5-11.5h-6L13 2Z" />
  </Base>
);

/** Wrapped gift — bundle offers. */
export const Gift = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 12v8.5h16V12" />
    <path d="M2.5 8h19v4h-19Z" />
    <path d="M12 8v12.5" />
    <path d="M12 8s-4.5.2-5.5-1.8C5.8 4.8 7 3.5 8.4 3.5 10.8 3.5 12 8 12 8Z" />
    <path d="M12 8s4.5.2 5.5-1.8c.7-1.4-.5-2.7-1.9-2.7C13.2 3.5 12 8 12 8Z" />
  </Base>
);

/**
 * Price tag — the mark for a discounted product, on the card and in the quick
 * view. Softer than a lightning bolt against the warm palette, and it reads as
 * "this costs less" whether or not a countdown sits next to it.
 */
export const Tag = (p: IconProps) => (
  <Base {...p}>
    <path d="M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4Z" />
    <circle cx="7.5" cy="7.5" r="1.25" />
  </Base>
);

/** Percent — cart-total discounts. */
export const Percent = (p: IconProps) => (
  <Base {...p}>
    <path d="M19 5 5 19" />
    <circle cx="6.8" cy="6.8" r="2.3" />
    <circle cx="17.2" cy="17.2" r="2.3" />
  </Base>
);

export const Home = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 11.5 12 4l8 7.5" />
    <path d="M6 10v9h4.5v-5h3v5H18v-9" />
  </Base>
);

export const User = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="3.5" />
    <path d="M5 20a7 7 0 0 1 14 0" />
  </Base>
);

export const Bell = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5h-15S6 13 6 9Z" />
    <path d="M10 18.5a2 2 0 0 0 4 0" />
  </Base>
);

export const Sun = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Base>
);

export const Moon = (p: IconProps) => (
  <Base {...p}>
    <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
  </Base>
);

/** Show what a password field holds. */
export const Eye = (p: IconProps) => (
  <Base {...p}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" />
    <circle cx="12" cy="12" r="2.8" />
  </Base>
);

export const EyeOff = (p: IconProps) => (
  <Base {...p}>
    <path d="M9.9 5.8A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16.6 16.6 0 0 1-2.7 3.4M6.3 7.4A16.3 16.3 0 0 0 2.5 12S6 18.5 12 18.5a9.4 9.4 0 0 0 4-.9" />
    <path d="M10 10.1a2.8 2.8 0 0 0 3.9 3.9M3.5 3.5l17 17" />
  </Base>
);

/** A door and an arrow out of it. */
export const LogOut = (p: IconProps) => (
  <Base {...p}>
    <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
    <path d="M4 12h10M8 8l-4 4 4 4" />
  </Base>
);

export const Search = (p: IconProps) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </Base>
);

export const Heart = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Base {...p} fill={filled ? "currentColor" : "none"}>
    <path d="M19.5 12.6 12 20l-7.5-7.4a4.6 4.6 0 0 1 0-6.5 4.6 4.6 0 0 1 6.5 0L12 6.6l1-1a4.6 4.6 0 0 1 6.5 0 4.6 4.6 0 0 1 0 6.5Z" />
  </Base>
);

export const Bag = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 8h12l-1 12H7L6 8Z" />
    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
  </Base>
);

/**
 * The basket button's bag: a soft-shouldered bag with a band across the top
 * and the handle drawn as a smile inside it. Rounder and friendlier than
 * `Bag`, which stays as the small inline mark in buttons and lists.
 */
export const ShopBag = (p: IconProps) => (
  <Base {...p}>
    <path d="M5.7 3.5A2 2 0 0 1 7.3 2.7h9.4a2 2 0 0 1 1.6.8l2.2 2.9c.3.4.5.9.5 1.4V19a2.3 2.3 0 0 1-2.3 2.3H5.3A2.3 2.3 0 0 1 3 19V7.8c0-.5.2-1 .5-1.4Z" />
    <path d="M3.4 6.6h17.2" />
    <path d="M15.8 10.3a3.8 3.8 0 0 1-7.6 0" />
  </Base>
);

/** Six-armed snowflake — the seasonal switch. */
export const Snowflake = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5" />
    <path d="M9.6 3.9 12 6.3l2.4-2.4M9.6 20.1 12 17.7l2.4 2.4M3.9 10.4l3.3-.9-.9-3.3M20.1 13.6l-3.3.9.9 3.3M6.3 17.7l.9-3.3-3.3-.9M17.7 6.3l-.9 3.3 3.3.9" />
  </Base>
);

/** Power — "stop all". */
export const Power = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3v8" />
    <path d="M6.7 6.6a7.5 7.5 0 1 0 10.6 0" />
  </Base>
);

/** Curved arrow back — undo. */
export const Undo = (p: IconProps) => (
  <Base {...p}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </Base>
);

/** Stacked sheets — "the whole catalogue". */
export const Layers = (p: IconProps) => (
  <Base {...p}>
    <path d="m12 3 9 5-9 5-9-5 9-5Z" />
    <path d="m3 13 9 5 9-5" />
  </Base>
);

/** Pen — edit in place. */
export const Pen = (p: IconProps) => (
  <Base {...p}>
    <path d="M14 5.5 18.5 10 8 20.5l-4.5 1 1-4.5L14 5.5Z" />
    <path d="M13 6.5 17.5 11" />
  </Base>
);

export const Cart = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="20" r="1.4" />
    <circle cx="17" cy="20" r="1.4" />
    <path d="M3 4h2l2.2 11.2a1.5 1.5 0 0 0 1.5 1.2h8.1a1.5 1.5 0 0 0 1.5-1.2L21 7H6" />
  </Base>
);

export const Package = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3 4 7v10l8 4 8-4V7l-8-4Z" />
    <path d="M4 7l8 4 8-4M12 11v10" />
  </Base>
);

export const Grid = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Base>
);

export const Sticker = (p: IconProps) => (
  <Base {...p}>
    <path d="M15.5 3H6a3 3 0 0 0-3 3v9.5L15.5 3Z" transform="translate(0 0)" />
    <path d="M20 8.5 8.5 20H18a3 3 0 0 0 3-3V8.5Z" opacity="0" />
    <path d="M14 3v5a3 3 0 0 0 3 3h4" />
    <path d="M21 11 11 21H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h8l7 8Z" />
  </Base>
);

export const Photo = (p: IconProps) => (
  <Base {...p}>
    <rect x="3" y="4" width="18" height="16" rx="2.5" />
    <circle cx="8.5" cy="9.5" r="1.6" />
    <path d="m4 17 4.5-4.5a2 2 0 0 1 2.8 0L20 21" />
  </Base>
);

export const Hexagon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 2.5 20 7v10l-8 4.5L4 17V7l8-4.5Z" />
  </Base>
);

export const Info = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 8h.01" />
  </Base>
);

export const Copy = (p: IconProps) => (
  <Base {...p}>
    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </Base>
);

export const Share = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 15V3" />
    <path d="m8 7 4-4 4 4" />
    <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
  </Base>
);

export const Download = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3v12" />
    <path d="m7 11 5 5 5-5" />
    <path d="M5 21h14" />
  </Base>
);

/** Printer — the production file beside the catalogue photo. */
export const Printer = (p: IconProps) => (
  <Base {...p}>
    <path d="M7 8V3h10v5" />
    <path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
    <rect x="7" y="14" width="10" height="7" rx="1" />
  </Base>
);

export const Cube = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 2.7 20 7v10l-8 4.3L4 17V7l8-4.3Z" />
    <path d="M4 7l8 4.3M20 7l-8 4.3M12 11.3V21.3" />
  </Base>
);

export const Check = (p: IconProps) => (
  <Base {...p}>
    <path d="m5 12.5 4.5 4.5L19 7" />
  </Base>
);

export const Plus = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 5v14M5 12h14" />
  </Base>
);

export const Minus = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 12h14" />
  </Base>
);

export const X = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Base>
);

export const Menu = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </Base>
);

export const ChevronEnd = (p: IconProps) => (
  // points toward the inline-end (left in RTL)
  <Base {...p}>
    <path d="m14 6-6 6 6 6" />
  </Base>
);

/**
 * Points down. Direction-neutral, so unlike ChevronEnd it needs no RTL flip —
 * it marks a disclosure that opens downward (see ExpandableNote).
 */
export const ChevronDown = (p: IconProps) => (
  <Base {...p}>
    <path d="m6 9 6 6 6-6" />
  </Base>
);

export const Star = ({ filled, ...p }: IconProps & { filled?: boolean }) => (
  <Base {...p} fill={filled ? "currentColor" : "none"}>
    <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9L12 3.5Z" />
  </Base>
);

export const Trash = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 7h16M9 7V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.4h7a1.5 1.5 0 0 0 1.5-1.4L18 7" />
  </Base>
);

export const Truck = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H14a1 1 0 0 1 1 1v9H3V6.5Z" />
    <path d="M15 9h3.2a1 1 0 0 1 .8.4L21 12v3h-6V9Z" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </Base>
);

export const Sliders = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 6h10M18 6h2M4 12h2M10 12h10M4 18h7M15 18h5" />
    <circle cx="16" cy="6" r="2" />
    <circle cx="8" cy="12" r="2" />
    <circle cx="13" cy="18" r="2" />
  </Base>
);

export const Globe = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" />
  </Base>
);

export const Droplet = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3.5c3 3.8 6 6.7 6 10a6 6 0 0 1-12 0c0-3.3 3-6.2 6-10Z" />
  </Base>
);

export const Sparkles = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3l1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3Z" />
    <path d="M19 14l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2Z" />
  </Base>
);

export const MapPin = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 21s7-6.3 7-11a7 7 0 0 0-14 0c0 4.7 7 11 7 11Z" />
    <circle cx="12" cy="10" r="2.5" />
  </Base>
);

export const Phone = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 4h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5V18a2 2 0 0 1-2 2A15 15 0 0 1 5 6a2 2 0 0 1 0-2Z" />
  </Base>
);

export const Instagram = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
    <circle cx="12" cy="12" r="3.6" />
    <circle cx="17" cy="7" r="0.6" fill="currentColor" />
  </Base>
);

export const Whatsapp = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1L4 20Z" />
    <path d="M9 9.2c.2-.6.5-.6.8-.6h.5c.2 0 .4 0 .6.5l.7 1.6c.1.2 0 .4-.1.5l-.5.6c-.1.2-.2.3 0 .6a6 6 0 0 0 2.4 2.1c.3.1.5.1.6 0l.6-.7c.2-.2.3-.1.5-.1l1.6.8c.2.1.4.2.4.4 0 .6-.4 1.4-.7 1.6-.4.3-1.6.8-3.4 0a8 8 0 0 1-3.9-3.9c-.6-1.3-.4-2.4-.2-2.9Z" />
  </Base>
);

/** Wi-Fi arcs struck through — no connection. */
export const WifiOff = (p: IconProps) => (
  <Base {...p}>
    <path d="M3 3l18 18" />
    <path d="M10.6 6.1A13 13 0 0 1 22 9.2l-2 2.1a10 10 0 0 0-3.2-1.9" />
    <path d="M2 9.2a13 13 0 0 1 4.3-2.7" />
    <path d="M5 12.9a8.5 8.5 0 0 1 2.6-1.7" />
    <path d="M16.9 16.9a8.5 8.5 0 0 0-3.4-2.1" />
    <path d="M8.5 16.5a4.5 4.5 0 0 1 5.2-.6" />
    <path d="M12 20h.01" />
  </Base>
);

/** Circular arrow — retry a failed action. */
export const Refresh = (p: IconProps) => (
  <Base {...p}>
    <path d="M20 11.5A8 8 0 1 0 18.4 17" />
    <path d="M20 4.5V11h-6.5" />
  </Base>
);

/** Key ring with a hanging tag — medals, which in this shop are keychains. */
export const Keychain = (p: IconProps) => (
  <Base {...p}>
    <circle cx="8" cy="6.5" r="4" />
    <path d="M10.8 9.3 13 11.5" />
    <rect x="11.5" y="11" width="9" height="10" rx="2.4" />
    <path d="M16 13.2v.01" />
  </Base>
);

/** A speaker with sound waves, or crossed out — section music on and off. */
export const Sound = ({ muted, ...p }: IconProps & { muted?: boolean }) => (
  <Base {...p}>
    <path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4Z" />
    {muted ? (
      <path d="m15.5 9.5 5 5M20.5 9.5l-5 5" />
    ) : (
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
    )}
  </Base>
);

/** A megaphone — a message from the shop. */
export const Megaphone = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 10v4a1.5 1.5 0 0 0 1.5 1.5H8L18 19V5L8 8.5H5.5A1.5 1.5 0 0 0 4 10Z" />
    <path d="M8 15.5 9.5 20h2.5l-1.4-4M20.5 10.5a2.5 2.5 0 0 1 0 3" />
  </Base>
);

/** A game disc. */
export const Disc = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8" />
  </Base>
);

/** One icon per custom product type, shared by the shop and the dashboard so
 *  they never diverge. */
export const CUSTOM_TYPE_ICON = {
  brooch: Award,
  sticker: Sticker,
  poster: Photo,
  medal: Keychain,
  disc: Disc,
  other: Cube,
} as const;
