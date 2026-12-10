import type { ParticleKind } from "@/lib/seasons";

/**
 * Every particle shape, drawn once as an SVG <symbol> and referenced by each
 * particle with <use>. Forty snowflakes are forty tiny references to one
 * drawing, not forty copies of it.
 *
 * Snow is `currentColor`, so the theme colours it (icy blue on the cream page,
 * white in dark mode — see --snow-ink in globals.css). The sweets are fixed
 * white-and-blue with a pale edge so they still read against the cream.
 */

export const spriteId = (kind: ParticleKind) => `rf-p-${kind}`;

const ARMS = [0, 60, 120, 180, 240, 300];

/** Pinwheel segments of a peppermint, precomputed — static geometry. */
const PEPPERMINT = ARMS.map((a) => {
  const r = 9.4;
  const rad = (d: number) => (d * Math.PI) / 180;
  const x1 = (r * Math.cos(rad(a))).toFixed(2);
  const y1 = (r * Math.sin(rad(a))).toFixed(2);
  const x2 = (r * Math.cos(rad(a + 32))).toFixed(2);
  const y2 = (r * Math.sin(rad(a + 32))).toFixed(2);
  // A curved inner edge turns plain pie slices into a swirl.
  const cx = (4 * Math.cos(rad(a - 30))).toFixed(2);
  const cy = (4 * Math.sin(rad(a - 30))).toFixed(2);
  return `M0 0Q${cx} ${cy} ${x1} ${y1}A${r} ${r} 0 0 1 ${x2} ${y2}Z`;
});

export function SeasonSprites() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      width="0"
      height="0"
      style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}
    >
      <defs>
        {/* Six-armed crystal with feathered branches — the glitter flake. */}
        <symbol id={spriteId("flake")} viewBox="-12 -12 24 24">
          <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            {ARMS.map((r) => (
              <path
                key={r}
                transform={`rotate(${r})`}
                d="M0 0V-10.5M0-6.6-2.8-9.3M0-6.6 2.8-9.3M0-3.3-1.9-5.1M0-3.3 1.9-5.1"
              />
            ))}
          </g>
          <circle r="1.4" fill="currentColor" />
        </symbol>

        {/* A plainer star of snow with beaded tips, for variety. */}
        <symbol id={spriteId("crystal")} viewBox="-12 -12 24 24">
          <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M0-9V9M-7.8-4.5 7.8 4.5M-7.8 4.5 7.8-4.5" />
          </g>
          <g fill="currentColor">
            {ARMS.map((r) => (
              <circle key={r} transform={`rotate(${r})`} cy="-10" r="1.5" />
            ))}
          </g>
          <circle r="2.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </symbol>

        {/* Four-point glint — the sparkle in "sparkling snow". */}
        <symbol id={spriteId("sparkle")} viewBox="-12 -12 24 24">
          <path
            fill="currentColor"
            d="M0-11.5C.9-3.6 3.6-.9 11.5 0 3.6.9.9 3.6 0 11.5-.9 3.6-3.6.9-11.5 0-3.6-.9-.9-3.6 0-11.5Z"
          />
        </symbol>

        <symbol id={spriteId("dot")} viewBox="-12 -12 24 24">
          <circle r="10" fill="currentColor" />
        </symbol>

        {/* Candy cane: a pale edge, a white body, and the body again in blue
            with a dash pattern — the dashes ARE the stripes. */}
        <symbol id={spriteId("cane")} viewBox="0 0 24 40">
          <g fill="none" strokeLinecap="round">
            <path d="M8.5 37V13.5a6 6 0 0 1 12 0v1.5" style={{ stroke: "var(--candy-edge)" }} strokeWidth="7.4" />
            <path d="M8.5 37V13.5a6 6 0 0 1 12 0v1.5" style={{ stroke: "var(--candy-white)" }} strokeWidth="5.6" />
            <path
              d="M8.5 37V13.5a6 6 0 0 1 12 0v1.5"
              stroke="currentColor"
              strokeWidth="5.6"
              strokeDasharray="2.6 3.2"
              strokeLinecap="butt"
            />
          </g>
        </symbol>

        {/* Peppermint swirl. */}
        <symbol id={spriteId("peppermint")} viewBox="-12 -12 24 24">
          <circle r="10.6" style={{ fill: "var(--candy-white)", stroke: "var(--candy-edge)" }} strokeWidth="1.3" />
          <g fill="currentColor">
            {PEPPERMINT.map((d) => (
              <path key={d} d={d} />
            ))}
          </g>
          <circle r="2.3" style={{ fill: "var(--candy-white)" }} />
        </symbol>

        {/* Wrapped sweet with twisted ends. */}
        <symbol id={spriteId("candy")} viewBox="-13 -13 26 26">
          <g style={{ fill: "var(--candy-white)", stroke: "var(--candy-edge)" }} strokeWidth="1.1" strokeLinejoin="round">
            <path d="M-6 0-12.2-5-10.6 0-12.2 5Z" />
            <path d="M6 0 12.2-5 10.6 0 12.2 5Z" />
          </g>
          <circle r="6.8" fill="currentColor" />
          <g style={{ stroke: "var(--candy-white)" }} strokeWidth="1.6" strokeLinecap="round" fill="none">
            <path d="M-3.6-5.2-1.2 5.6M1.2-5.6 3.6 5.2" />
          </g>
        </symbol>
      </defs>
    </svg>
  );
}
