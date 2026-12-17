// ==========================================================================
//  The living room: where each present hides, and how a present is drawn.
//
//  Coordinates are in the room drawing's units (1600 x 1000, floor at y 780).
//  For each hiding spot:
//    label   how the family's watch page describes it
//    hide    where the present sits while hidden (x, y = bottom-centre of the
//            box; r = tilt in degrees; s = size)
//    zone    the area you can grab it by (a bit bigger than what's visible)
//    out     where it lands, out in the open, once she's pulled it out
//    sparkle where the hint sparkle appears, relative to the present
// ==========================================================================

export const SPOTS = {
  couch: {
    label: "achter de bank",
    hide: { x: 930, y: 690, r: 6, s: 1 },
    zone: { x: 860, y: 548, w: 150, h: 92 },
    out: { x: 745, y: 945 },
    sparkle: { x: 34, y: -128 },
  },
  tree: {
    label: "onder de boom",
    hide: { x: 566, y: 816, r: -3, s: 1 },
    zone: { x: 494, y: 736, w: 140, h: 92 },
    out: { x: 492, y: 948 },
    sparkle: { x: 44, y: -16 },
  },
  stocking: {
    label: "in een kerstsok",
    hide: { x: 1300, y: 532, r: -8, s: 0.42 },
    zone: { x: 1262, y: 446, w: 76, h: 100 },
    out: { x: 1225, y: 945 },
    sparkle: { x: 20, y: -130 },
  },
  armchair: {
    label: "achter de fauteuil",
    hide: { x: 1548, y: 712, r: -10, s: 0.9 },
    zone: { x: 1494, y: 574, w: 106, h: 80 },
    out: { x: 1460, y: 948 },
    sparkle: { x: 30, y: -126 },
  },
  curtain: {
    label: "achter het gordijn",
    hide: { x: 104, y: 812, r: 0, s: 1 },
    zone: { x: 96, y: 690, w: 92, h: 130 },
    out: { x: 388, y: 950 }, // (the gingerbread village is on the floor by the window)
    sparkle: { x: 46, y: -60 },
  },
  table: {
    label: "onder het tafelkleed",
    hide: { x: 1150, y: 810, r: 4, s: 0.9 },
    zone: { x: 1136, y: 714, w: 80, h: 106 },
    out: { x: 990, y: 948 },
    sparkle: { x: 48, y: -24 },
  },
};

// Spots used, in this order, for presents that don't pick one in config.js
export const SPOT_ORDER = ["couch", "tree", "stocking", "armchair", "curtain", "table"];

// Wrapping paper and ribbon colors for each color name in config.js
export const WRAPS = {
  cranberry: ["#b8283f", "#e2a73a"],
  frost: ["#5b8db8", "#f3f6f2"],
  gold: ["#e2a73a", "#b8283f"],
  plum: ["#7a3b6b", "#e2a73a"],
  holly: ["#2f7a55", "#b8283f"],
};

/** Give every present a hiding spot: its own choice if free, otherwise the next free one. */
export function assignSpots(presents) {
  const taken = new Set();
  const result = new Map();
  for (const present of presents) {
    if (SPOTS[present.spot] && !taken.has(present.spot)) {
      taken.add(present.spot);
      result.set(present.id, present.spot);
    }
  }
  for (const present of presents) {
    if (result.has(present.id)) continue;
    const free = SPOT_ORDER.find((key) => !taken.has(key));
    if (!free) {
      console.warn(`[room] No hiding spot left for "${present.id}". The room has ${SPOT_ORDER.length}.`);
      continue;
    }
    taken.add(free);
    result.set(present.id, free);
  }
  return result;
}

/**
 * SVG for one present. Local coordinates: (0, 0) is the bottom-centre of the box.
 * Parts the page styles or animates: .g-box, .g-lid, .g-tag, .g-glow, .g-inside,
 * .g-hint (the question-mark card inside an opened present), .g-sparkle
 */
export function giftMarkup(color, sparkle, size) {
  const [wrap, ribbon] = WRAPS[color] ?? WRAPS.cranberry;
  const k = 1 / size; // keep the sparkle the same size on small presents
  return `
    <ellipse class="g-shadow" cx="0" cy="2" rx="66" ry="10" fill="#000" opacity="0.28"/>
    <g class="g-glow"><ellipse cx="0" cy="-96" rx="86" ry="64" fill="url(#gift-glow)"/></g>
    <g class="g-hint">
      <g class="g-hint__card">
        <g transform="rotate(7 0 -108)">
          <rect x="-31" y="-156" width="62" height="96" rx="7" fill="#fffaf0"/>
          <rect x="-31" y="-156" width="62" height="96" rx="7" fill="none" stroke="#e2a73a" stroke-width="3"/>
          <text class="g-hint__q" x="0" y="-100" text-anchor="middle">?</text>
        </g>
      </g>
    </g>
    <g class="g-box">
      <rect class="g-box__paper" x="-56" y="-88" width="112" height="88" rx="6" fill="${wrap}"/>
      <rect x="-56" y="-88" width="112" height="88" rx="6" fill="url(#gift-dots)"/>
      <rect x="-56" y="-54" width="112" height="16" fill="${ribbon}"/>
      <rect x="-9" y="-88" width="18" height="88" fill="${ribbon}"/>
      <rect x="-56" y="-88" width="112" height="10" fill="#000" opacity="0.18"/>
      <rect class="g-inside" x="-52" y="-88" width="104" height="12" rx="3" fill="#2a1a10"/>
    </g>
    <g class="g-lid">
      <rect x="-62" y="-106" width="124" height="24" rx="6" fill="${wrap}"/>
      <rect x="-62" y="-106" width="124" height="24" rx="6" fill="url(#gift-dots)"/>
      <rect x="-9" y="-106" width="18" height="24" fill="${ribbon}"/>
      <ellipse cx="-22" cy="-118" rx="21" ry="12" fill="none" stroke="${ribbon}" stroke-width="8" transform="rotate(-22 -22 -118)"/>
      <ellipse cx="22" cy="-118" rx="21" ry="12" fill="none" stroke="${ribbon}" stroke-width="8" transform="rotate(22 22 -118)"/>
      <path d="M -4 -110 L -14 -94 M 4 -110 L 14 -94" stroke="${ribbon}" stroke-width="7" stroke-linecap="round"/>
      <rect x="-9" y="-125" width="18" height="16" rx="5" fill="${ribbon}"/>
    </g>
    <g class="g-tag">
      <path d="M 0 -112 Q 30 -100 -52 -40" fill="none" stroke="#e8dcc6" stroke-width="2"/>
      <g transform="translate(4 -38) rotate(-4)">
        <path d="M -70 -25 H 72 V 25 H -70 L -82 0 Z" fill="#d2a979"/>
        <path d="M -70 -25 H 72 V -21 H -70 Z" fill="#fff" opacity="0.18"/>
        <circle cx="-72" cy="0" r="3.5" fill="#2e1e12" opacity="0.55"/>
        <text class="g-tag__title" x="2" y="0" text-anchor="middle"></text>
        <text class="g-tag__status" x="2" y="17" text-anchor="middle"></text>
      </g>
    </g>
    <g transform="translate(${sparkle.x} ${sparkle.y}) scale(${k.toFixed(3)})">
      <g class="g-sparkle">
        <path d="M 0 -16 Q 2 -2 16 0 Q 2 2 0 16 Q -2 2 -16 0 Q -2 -2 0 -16 Z" fill="#fff7d6"/>
      </g>
    </g>`;
}
