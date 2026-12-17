// ==========================================================================
//  The drawings in her book: little scenes for every chapter, the bits of
//  scrapbook (stickers, stamps, doodles) and the gingerbread men hiding on
//  the pages. All SVG, drawn in the same style as the living room.
// ==========================================================================

import { escapeText, escapeAttr } from "./mistletoe.js";

const INK = "#3b2a1f";

/** Shared filters and colours (once per book, also in the copy she keeps). */
export function bookDefs() {
  return `<svg class="bk-defs" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0"><defs>
    <filter id="bk-rough" x="-4%" y="-4%" width="108%" height="108%">
      <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <filter id="bk-wash" x="-8%" y="-8%" width="116%" height="116%">
      <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="3" seed="11" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="10" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <radialGradient id="bk-ginger" cx="0.45" cy="0.4" r="0.65"><stop offset="0" stop-color="#d79552"/><stop offset="1" stop-color="#b06a2c"/></radialGradient>
    <linearGradient id="bk-foil" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="#fbe7a6"/><stop offset="0.45" stop-color="#e0ad4c"/><stop offset="0.7" stop-color="#c38a2a"/><stop offset="1" stop-color="#f0cf7a"/></linearGradient>
    <linearGradient id="bk-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#132540"/><stop offset="1" stop-color="#3d5d8c"/></linearGradient>
    <linearGradient id="bk-dusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcf8a"/><stop offset="1" stop-color="#fff1d6"/></linearGradient>
    <radialGradient id="bk-glow" r="0.5"><stop offset="0" stop-color="#ffd98a" stop-opacity="0.9"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
    <pattern id="bk-bricks" width="28" height="16" patternUnits="userSpaceOnUse">
      <rect width="28" height="16" fill="#a8543f"/><path d="M 0 0.5 H 28 M 0 8.5 H 28 M 14 0 V 8 M 0 8 V 16 M 28 8 V 16" stroke="#c98b6e" stroke-width="1.4" opacity="0.6"/>
    </pattern>
  </defs></svg>`;
}

// ==========================================================================
//  Bits of scrapbook
// ==========================================================================

function starPoints(outer, inner, n = 5) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    return `${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r).toFixed(1)}`;
  }).join(" L ");
}

/** A gold star sticker (or an empty one, pencilled in). */
export function starSticker(on = true) {
  const d = `M ${starPoints(16, 7.2)} Z`;
  if (!on) return `<svg class="bk-star" viewBox="-20 -20 40 40" aria-hidden="true"><path d="${d}" fill="none" stroke="#b9a98d" stroke-width="1.6" stroke-dasharray="3 3" stroke-linejoin="round"/></svg>`;
  return `<svg class="bk-star" viewBox="-20 -20 40 40" aria-hidden="true"><path d="${d}" fill="#fffdf6" stroke="#fffdf6" stroke-width="6" stroke-linejoin="round"/>
    <path d="${d}" fill="url(#bk-foil)" stroke="#b07a1f" stroke-width="0.8" stroke-linejoin="round"/><path d="M -4 -9 L -1 -3" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.8"/></svg>`;
}

export function stars(n, of = 3) {
  return `<span class="bk-stars" role="img" aria-label="${n} van de ${of} sterren">${Array.from({ length: of }, (_, i) => starSticker(i < n)).join("")}</span>`;
}

/** A sprig of holly, to put between parts. */
export function holly(className = "bk-rule") {
  return `<svg class="${className}" viewBox="0 0 120 22" aria-hidden="true">
    <path d="M 6 13 Q 40 9 60 12 Q 82 15 114 10" fill="none" stroke="#8a6a44" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M 60 12 Q 46 2 34 6 Q 40 8 38 12 Q 44 12 46 16 Q 50 12 60 12 Z" fill="#2f7a55"/>
    <path d="M 60 12 Q 74 2 86 6 Q 80 8 82 12 Q 76 12 74 16 Q 70 12 60 12 Z" fill="#3c8c63"/>
    <circle cx="57" cy="14" r="3.4" fill="#c23048"/><circle cx="63" cy="15" r="3.4" fill="#d8404f"/><circle cx="60" cy="9" r="3.2" fill="#b8283f"/>
  </svg>`;
}

const DOODLES = {
  star: `<path d="M 0 -14 L 4 -4 L 14 -3 L 6 4 L 9 14 L 0 8 L -9 14 L -6 4 L -14 -3 L -4 -4 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  snow: `<g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M 0 -13 V 13 M -11 -6.5 L 11 6.5 M -11 6.5 L 11 -6.5"/><path d="M -3 -10 L 0 -7 L 3 -10 M -3 10 L 0 7 L 3 10"/></g>`,
  heart: `<path d="M 0 11 C -16 0 -12 -12 -5 -12 C -2 -12 0 -9 0 -7 C 0 -9 2 -12 5 -12 C 12 -12 16 0 0 11 Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>`,
  sparkle: `<path d="M 0 -12 Q 2 -2 12 0 Q 2 2 0 12 Q -2 2 -12 0 Q -2 -2 0 -12 Z" fill="currentColor"/>`,
  swirl: `<path d="M -14 4 Q -10 -10 2 -8 Q 12 -6 8 4 Q 4 10 -2 6 Q -6 2 -1 -1" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  arrow: `<path d="M -30 -8 Q -6 -14 14 2 M 14 2 L 4 2 M 14 2 L 11 -8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  arrowDown: `<path d="M -6 -26 Q -12 -4 2 14 M 2 14 L -8 10 M 2 14 L 4 3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
};

/** A little pen doodle (star, snow, heart, sparkle, swirl, arrow, arrowDown), placed on the page. */
export function doodle(kind, { x, y, size = 30, rotate = 0, color = "#c8902e", className = "" } = {}) {
  return `<svg class="bk-doodle ${className}" viewBox="-16 -16 32 32" aria-hidden="true" style="position:absolute;left:${x}px;top:${y}px;width:${size}px;height:${size}px;color:${color};transform:rotate(${rotate}deg);overflow:visible">${DOODLES[kind] ?? DOODLES.star}</svg>`;
}

// the runaway gingerbread man from the living room (js/runaways.js)
const GINGER = `<g fill="#7a4318" stroke="#7a4318" stroke-width="7" stroke-linejoin="round"><circle cx="0" cy="-31" r="17"/><rect x="-17" y="-19" width="34" height="43" rx="13"/><rect x="-43" y="-15" width="86" height="19" rx="9.5"/><rect x="-19" y="8" width="16" height="40" rx="8" transform="rotate(14 -11 10)"/><rect x="3" y="8" width="16" height="40" rx="8" transform="rotate(-14 11 10)"/></g>
  <g fill="#c47c3c"><circle cx="0" cy="-31" r="17"/><rect x="-17" y="-19" width="34" height="43" rx="13"/><rect x="-43" y="-15" width="86" height="19" rx="9.5"/><rect x="-19" y="8" width="16" height="40" rx="8" transform="rotate(14 -11 10)"/><rect x="3" y="8" width="16" height="40" rx="8" transform="rotate(-14 11 10)"/></g>
  <path d="M -40 -12 q 3 5 6 0 q 3 5 6 0 M 28 -12 q 3 5 6 0 q 3 5 6 0" fill="none" stroke="#fffaf0" stroke-width="4" stroke-linecap="round"/>
  <path d="M -7 -24 Q 0 -18 7 -24" fill="none" stroke="#fffaf0" stroke-width="4" stroke-linecap="round"/>
  <circle cx="-6" cy="-34" r="3" fill="#3b2314"/><circle cx="6" cy="-34" r="3" fill="#3b2314"/><circle cy="-5" r="4" fill="#c23048"/><circle cy="8" r="4" fill="#2f7a55"/>`;

export function gingerMarkup() {
  return GINGER;
}

/**
 * A gingerbread man hiding on the page (boek/viewer.js counts them).
 * Partly tucked behind something is good: z sets what he hides behind.
 */
export function hiddenCookie(id, { x, y, rotate = 0, size = 34, z = 8 } = {}) {
  return `<span class="bk-find" data-find="${id}" role="button" tabindex="0" aria-label="Een verstopt peperkoekmannetje"
    style="left:${x}px;top:${y}px;width:${size}px;height:${size * 1.06}px;z-index:${z};transform:rotate(${rotate}deg)">
    <svg viewBox="-52 -56 104 110"><g class="bk-find__ring"><circle r="58" fill="#fff3c4" opacity="0.7"/><circle r="58" fill="none" stroke="#e2a73a" stroke-width="5" stroke-dasharray="10 9"/></g>${GINGER}</svg></span>`;
}

/** A round ink stamp, a bit smudged. */
export function stamp(text, { x, y, rotate = -14, size = 104, color = "#b8283f" } = {}) {
  return `<span class="bk-stamp" aria-hidden="true" style="left:${x}px;top:${y}px;width:${size}px;height:${size}px;transform:rotate(${rotate}deg);color:${color}">${escapeText(text)}</span>`;
}

/** A strip of washi tape. */
export function tape({ x, y, rotate = -6, width = 86, kind = "" } = {}) {
  return `<span class="bk-tape${kind ? ` bk-tape--${kind}` : ""}" aria-hidden="true" style="left:${x}px;top:${y}px;width:${width}px;transform:rotate(${rotate}deg)"></span>`;
}

/** A photo, as a polaroid taped onto the page (tap: big). */
export function polaroid({ src, caption = "", x, y, width = 150, rotate = 0, tapeKind = "", alt = "" } = {}) {
  return `<figure class="bk-polaroid" data-zoom role="button" tabindex="0" aria-label="${escapeAttr(caption || alt || "Foto")}, tik om te vergroten"
    style="left:${x}px;top:${y}px;width:${width}px;transform:rotate(${rotate}deg)">
    ${tape({ x: width / 2 - 38, y: -12, rotate: -rotate * 0.6 - 4, width: 76, kind: tapeKind })}
    <img src="${escapeAttr(src)}" alt="${escapeAttr(alt || caption)}" loading="lazy" decoding="async">
    <figcaption>${escapeText(caption)}</figcaption></figure>`;
}

// ==========================================================================
//  The cover: the house in Rozenburg on a snowy night, a little plane coming in
// ==========================================================================

export function coverPlate() {
  const flakes = [[30, 40], [70, 110], [118, 26], [160, 88], [210, 30], [252, 70], [282, 120], [40, 150], [268, 160], [192, 130], [96, 70], [236, 110]]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.6 + (i % 3) * 0.6}" fill="#fff" opacity="0.85"/>`).join("");
  return `<svg class="bk-cover__plate" viewBox="0 0 300 230" aria-hidden="true">
    <rect width="300" height="230" fill="url(#bk-sky)"/>
    <circle cx="246" cy="44" r="22" fill="#f6eed2"/><circle cx="238" cy="38" r="4" fill="#e5dbb8"/><circle cx="252" cy="52" r="3" fill="#e5dbb8"/>
    <circle cx="246" cy="44" r="34" fill="#f6eed2" opacity="0.12"/>
    ${flakes}
    <!-- the little plane, all the way from Bonaire -->
    <path d="M -6 96 Q 40 60 98 52" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="2 7" stroke-linecap="round" opacity="0.8"/>
    <g transform="translate(110 48) rotate(-8)">
      <path d="M -18 0 Q -16 -5 -6 -5 L 16 -4 Q 24 -2 24 1 Q 24 4 16 4 L -6 5 Q -16 5 -18 0 Z" fill="#fff"/>
      <path d="M -2 -4 L -10 -16 L -4 -16 L 8 -4 Z" fill="#e7ecf2"/><path d="M -2 3 L -12 14 L -5 14 L 8 4 Z" fill="#d5dde6"/>
      <path d="M -18 0 L -22 -10 L -15 -9 L -12 -3 Z" fill="#c23048"/>
      <path d="M -10 0 H 14" stroke="#c23048" stroke-width="1.6"/>
      <circle cx="18" cy="-1" r="1.4" fill="#5b8db8"/><circle cx="13" cy="-1" r="1.4" fill="#5b8db8"/><circle cx="8" cy="-1" r="1.4" fill="#5b8db8"/>
    </g>
    <!-- snowy hills, the house -->
    <path d="M 0 176 Q 70 150 150 166 Q 230 182 300 158 V 230 H 0 Z" fill="#dfe9f3"/>
    <g transform="translate(150 182)">
      <rect x="-12" y="-104" width="12" height="26" fill="#7a3a2c"/><rect x="-14" y="-108" width="16" height="7" rx="2" fill="#f4f8fb"/>
      <path d="M -6 -112 Q -14 -124 -4 -132 Q 6 -138 0 -150" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
      <path d="M -62 -54 L 0 -112 L 62 -54 Z" fill="#59324a"/>
      <path d="M -66 -52 L 0 -116 L 66 -52 L 58 -48 L 0 -104 L -58 -48 Z" fill="#f4f8fb"/>
      <rect x="-54" y="-56" width="108" height="64" fill="url(#bk-bricks)"/>
      <!-- the window: the tree inside, and Mistletoe on the sill -->
      <rect x="-42" y="-44" width="40" height="34" rx="2" fill="#ffd98a"/>
      <circle cx="-22" cy="-27" r="26" fill="url(#bk-glow)"/>
      <path d="M -32 -14 L -22 -40 L -12 -14 Z" fill="#2f7a55"/><circle cx="-22" cy="-40" r="2" fill="#f2c14e"/>
      <circle cx="-26" cy="-24" r="1.6" fill="#c23048"/><circle cx="-18" cy="-20" r="1.6" fill="#5b8db8"/>
      <g fill="#3a3f48"><ellipse cx="-8" cy="-15" rx="6" ry="5"/><circle cx="-8" cy="-22" r="4.2"/><path d="M -12 -24 L -12 -30 L -9 -26 Z M -4 -24 L -4 -30 L -7 -26 Z"/><path d="M -2 -13 Q 4 -12 3 -20" fill="none" stroke="#3a3f48" stroke-width="2"/></g>
      <path d="M -42 -27 H -2 M -22 -44 V -10" stroke="#e0b866" stroke-width="2"/>
      <rect x="-45" y="-11" width="46" height="5" rx="1" fill="#f4f8fb"/>
      <!-- the front door with its wreath -->
      <rect x="12" y="-40" width="28" height="48" rx="13" fill="#2f5a46"/>
      <circle cx="26" cy="-24" r="7" fill="none" stroke="#2f7a55" stroke-width="4"/><circle cx="26" cy="-17" r="2" fill="#c23048"/>
      <circle cx="35" cy="-12" r="1.6" fill="#e2a73a"/>
      <rect x="8" y="8" width="36" height="5" rx="1" fill="#f4f8fb"/>
      <circle cx="48" cy="-30" r="12" fill="url(#bk-glow)"/><rect x="45" y="-34" width="6" height="9" rx="1" fill="#ffd98a" stroke="#3b2a1f" stroke-width="1"/>
    </g>
    <!-- footprints in the snow, up to the door -->
    <g fill="#b9cadb" opacity="0.9">${[[188, 224], [178, 214], [190, 205], [180, 197], [190, 191]].map(([x, y], i) => `<ellipse cx="${x}" cy="${y}" rx="${3.2 - i * 0.3}" ry="${1.8 - i * 0.15}"/>`).join("")}</g>
    <path d="M 0 196 Q 60 184 110 196 Q 160 208 300 190 V 230 H 0 Z" fill="#f4f8fb"/>
  </svg>`;
}

// ==========================================================================
//  The flight: from Bonaire, over the ocean, to Rozenburg
// ==========================================================================

export function flightMap({ from = "Bonaire", to = "Rozenburg", km = 7750, temperature = { from: 29, to: 4 } } = {}) {
  const kmText = Number(km).toLocaleString("nl-NL");
  return `<svg class="bk-art bk-art--map" viewBox="0 0 400 270" role="img" aria-label="Een kaart: van ${escapeAttr(from)} over de oceaan naar ${escapeAttr(to)}">
    <rect x="6" y="6" width="388" height="258" rx="6" fill="#e9f1f2"/>
    <g filter="url(#bk-wash)" opacity="0.85">
      <rect x="14" y="14" width="372" height="242" rx="10" fill="#a9cfe0" opacity="0.55"/>
      <ellipse cx="120" cy="150" rx="120" ry="80" fill="#8cc0d8" opacity="0.4"/>
    </g>
    <g stroke="#6e9fbb" stroke-width="1.6" fill="none" stroke-linecap="round" opacity="0.7">
      <path d="M 150 120 q 6 -5 12 0 t 12 0"/><path d="M 210 190 q 6 -5 12 0 t 12 0"/><path d="M 120 210 q 6 -5 12 0 t 12 0"/><path d="M 262 120 q 6 -5 12 0 t 12 0"/>
    </g>
    <!-- Bonaire: sand, a cactus, a flamingo, the sun -->
    <g filter="url(#bk-rough)">
      <path d="M 36 226 Q 34 202 56 196 Q 80 186 102 198 Q 122 206 116 222 Q 112 238 86 240 Q 52 244 36 226 Z" fill="#f3dca0" stroke="${INK}" stroke-width="1.6"/>
      <path d="M 50 222 Q 60 210 80 214 Q 98 216 104 226" fill="#bcd58a" opacity="0.7"/>
    </g>
    <g transform="translate(58 214)"><path d="M 0 0 V -22 M 0 -12 Q -7 -12 -7 -18 M 0 -15 Q 6 -15 6 -21" stroke="#3c8c63" stroke-width="5" stroke-linecap="round" fill="none"/></g>
    <g transform="translate(92 212)"><path d="M 0 -20 Q 8 -30 2 -36 Q -4 -40 -6 -34" fill="none" stroke="#ee8aa6" stroke-width="3" stroke-linecap="round"/><ellipse cx="2" cy="-14" rx="8" ry="5" fill="#ee8aa6"/><path d="M -2 -10 V 2 M 3 -10 L 5 2" stroke="#d76f8e" stroke-width="1.5"/><path d="M -6 -34 L -10 -32" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g>
    <g transform="translate(36 52)"><circle r="16" fill="#ffd166"/><g stroke="#f4a13a" stroke-width="3" stroke-linecap="round">${Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4; return `<path d="M ${(Math.cos(a) * 21).toFixed(1)} ${(Math.sin(a) * 21).toFixed(1)} L ${(Math.cos(a) * 27).toFixed(1)} ${(Math.sin(a) * 27).toFixed(1)}"/>`; }).join("")}</g></g>
    <text x="78" y="56" font-family="Caveat, cursive" font-weight="700" font-size="22" fill="#c2552d">${temperature.from}°</text>
    <!-- the Netherlands: a cold coast, houses with snow, a windmill -->
    <g filter="url(#bk-rough)">
      <path d="M 300 14 L 386 14 L 386 120 Q 360 116 350 102 Q 330 92 320 72 Q 300 58 304 40 Q 298 26 300 14 Z" fill="#cfe3c6" stroke="${INK}" stroke-width="1.6"/>
    </g>
    <g transform="translate(346 66)">
      <rect x="-18" y="-10" width="14" height="14" fill="#a8543f"/><path d="M -20 -10 L -11 -19 L -2 -10 Z" fill="#fff" stroke="${INK}" stroke-width="1"/>
      <rect x="2" y="-14" width="14" height="18" fill="#b8664a"/><path d="M 0 -14 L 9 -24 L 18 -14 Z" fill="#fff" stroke="${INK}" stroke-width="1"/>
      <rect x="-14" y="-6" width="5" height="5" fill="#ffd98a"/><rect x="7" y="-9" width="5" height="5" fill="#ffd98a"/>
    </g>
    <g transform="translate(370 44)"><path d="M -4 14 L -2 -6 L 2 -6 L 4 14 Z" fill="#8a6a44"/><g stroke="${INK}" stroke-width="1.6"><path d="M 0 -6 L -12 -18 M 0 -6 L 12 -18 M 0 -6 L -12 6 M 0 -6 L 12 6"/></g></g>
    <g transform="translate(322 36)" color="#7fa8c9">${DOODLES.snow}</g>
    <text x="300" y="128" font-family="Caveat, cursive" font-weight="700" font-size="22" fill="#4d7fa8">${temperature.to}°</text>
    <!-- the route -->
    <path d="M 100 194 Q 170 60 318 84" fill="none" stroke="#b8283f" stroke-width="2.6" stroke-dasharray="3 8" stroke-linecap="round"/>
    <g transform="translate(232 82) rotate(-12)">
      <path d="M -18 0 Q -16 -5 -6 -5 L 16 -4 Q 24 -2 24 1 Q 24 4 16 4 L -6 5 Q -16 5 -18 0 Z" fill="#fff" stroke="${INK}" stroke-width="1.4"/>
      <path d="M -2 -4 L -10 -16 L -4 -16 L 8 -4 Z" fill="#fff" stroke="${INK}" stroke-width="1.2"/><path d="M -2 3 L -12 14 L -5 14 L 8 4 Z" fill="#fff" stroke="${INK}" stroke-width="1.2"/>
      <path d="M -18 0 L -22 -10 L -15 -9 L -12 -3 Z" fill="#c23048"/>
      <circle cx="16" cy="-1" r="1.4" fill="#5b8db8"/><circle cx="10" cy="-1" r="1.4" fill="#5b8db8"/><circle cx="4" cy="-1" r="1.4" fill="#5b8db8"/>
    </g>
    <text x="62" y="186" font-family="Caveat, cursive" font-weight="700" font-size="25" fill="${INK}">${escapeText(from)}</text>
    <text x="300" y="154" font-family="Caveat, cursive" font-weight="700" font-size="25" fill="${INK}" text-anchor="middle">${escapeText(to)}</text>
    <text x="186" y="150" font-family="Caveat, cursive" font-weight="700" font-size="21" fill="#b8283f" transform="rotate(-8 186 150)">${kmText} km</text>
    <!-- a compass rose -->
    <g transform="translate(350 222)" opacity="0.85"><circle r="20" fill="none" stroke="${INK}" stroke-width="1.2"/><path d="M 0 -24 L 5 0 L 0 24 L -5 0 Z" fill="#c8902e" stroke="${INK}" stroke-width="1"/><path d="M -24 0 L 0 4 L 24 0 L 0 -4 Z" fill="#fffaf0" stroke="${INK}" stroke-width="1"/><text y="-28" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="10" fill="${INK}">N</text></g>
    <rect x="6" y="6" width="388" height="258" rx="6" fill="none" stroke="#8a6a44" stroke-width="2"/>
  </svg>`;
}

// ==========================================================================
//  The front door in Rozenburg (with someone peeking through the cat flap)
// ==========================================================================

export function doorScene() {
  return `<svg class="bk-art bk-art--door" viewBox="0 0 320 330" role="img" aria-label="De voordeur, met een kerstkrans en sneeuw op de stoep">
    <rect x="0" y="0" width="320" height="300" fill="url(#bk-bricks)"/>
    <rect x="0" y="0" width="320" height="300" fill="#2a1a10" opacity="0.12"/>
    <!-- the door frame and the door -->
    <rect x="86" y="34" width="148" height="248" rx="4" fill="#efe4cf"/>
    <path d="M 98 42 H 222 V 280 H 98 Z" fill="#2f5a46"/>
    <rect x="98" y="42" width="124" height="238" fill="none" stroke="#24473a" stroke-width="3"/>
    <rect x="112" y="150" width="40" height="56" rx="3" fill="none" stroke="#24473a" stroke-width="3"/><rect x="168" y="150" width="40" height="56" rx="3" fill="none" stroke="#24473a" stroke-width="3"/>
    <rect x="112" y="216" width="40" height="44" rx="3" fill="none" stroke="#24473a" stroke-width="3"/><rect x="168" y="216" width="40" height="44" rx="3" fill="none" stroke="#24473a" stroke-width="3"/>
    <!-- the house number: 24, of course -->
    <rect x="144" y="50" width="32" height="20" rx="3" fill="#e2a73a"/><text x="160" y="65" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="15" fill="#3b2a1f">24</text>
    <!-- the wreath -->
    <g transform="translate(160 104)">
      <circle r="32" fill="none" stroke="#2f7a55" stroke-width="16"/>
      <circle r="32" fill="none" stroke="#3c8c63" stroke-width="7" stroke-dasharray="5 9"/>
      ${[0, 50, 110, 170, 230, 290].map((a) => { const r = (a * Math.PI) / 180; return `<circle cx="${(Math.cos(r) * 32).toFixed(1)}" cy="${(Math.sin(r) * 32).toFixed(1)}" r="4.5" fill="#c23048"/>`; }).join("")}
      <path d="M -12 30 Q 0 22 12 30 L 16 46 L 4 38 L 0 50 L -4 38 L -16 46 Z" fill="#c23048"/>
      <path d="M -16 22 Q -30 14 -26 30 Q -20 38 -4 30 Z M 16 22 Q 30 14 26 30 Q 20 38 4 30 Z" fill="#c23048"/>
      <circle cy="28" r="6" fill="#a8233a"/>
    </g>
    <circle cx="204" cy="190" r="5" fill="#e2a73a"/><rect x="200" y="186" width="8" height="12" rx="3" fill="#e2a73a"/>
    <!-- the cat flap, and who's behind it -->
    <rect x="136" y="242" width="48" height="36" rx="8" fill="#24473a"/>
    <g transform="translate(160 278)">
      <clipPath id="bk-catflap"><rect x="-22" y="-34" width="44" height="34" rx="7"/></clipPath>
      <g clip-path="url(#bk-catflap)"><g transform="translate(-26 -36) scale(0.44)">
        <path d="M 18 60 L 22 22 L 50 44 Z" fill="#6b707a"/><path d="M 102 60 L 98 22 L 70 44 Z" fill="#6b707a"/>
        <ellipse cx="60" cy="78" rx="46" ry="40" fill="#7c828c"/><ellipse cx="60" cy="94" rx="21" ry="14" fill="#eef0f2"/>
        <circle cx="43" cy="74" r="7" fill="#2a2d33"/><circle cx="77" cy="74" r="7" fill="#2a2d33"/><circle cx="45" cy="72" r="2.4" fill="#fff"/><circle cx="79" cy="72" r="2.4" fill="#fff"/>
        <path d="M 55 86 L 65 86 L 60 92 Z" fill="#e3879a"/>
      </g></g>
    </g>
    <!-- a lantern with a candle -->
    <circle cx="264" cy="128" r="40" fill="url(#bk-glow)" opacity="0.7"/>
    <g transform="translate(264 120)"><rect x="-3" y="-36" width="6" height="12" fill="#3b2a1f"/><path d="M -14 -24 H 14 L 10 -18 H -10 Z" fill="#3b2a1f"/>
      <rect x="-11" y="-18" width="22" height="30" fill="#ffe3a0" stroke="#3b2a1f" stroke-width="3"/><path d="M 0 -10 Q 4 -4 0 2 Q -4 -4 0 -10 Z" fill="#f4a13a"/><rect x="-3" y="2" width="6" height="8" fill="#fffaf0"/>
      <path d="M -14 12 H 14 L 10 18 H -10 Z" fill="#3b2a1f"/></g>
    <!-- snow on the step, the mat, and her footprints -->
    <path d="M 70 282 H 250 V 296 H 70 Z" fill="#cfc6b4"/>
    <rect x="114" y="284" width="92" height="12" rx="2" fill="#9d6a1d"/><text x="160" y="294" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="9" letter-spacing="2" fill="#f3e2b8">WELKOM</text>
    <path d="M 0 292 Q 40 282 74 290 Q 80 296 70 300 H 250 Q 244 294 252 288 Q 290 280 320 292 V 330 H 0 Z" fill="#f4f8fb"/>
    <g fill="#c4d3e2">${[[150, 326], [168, 318], [148, 311], [166, 304]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="5" ry="2.6"/>`).join("")}</g>
    <path d="M 0 0 H 320" stroke="#f4f8fb" stroke-width="8"/>
  </svg>`;
}

// ==========================================================================
//  The living room, sketched: where she found each present
// ==========================================================================

// where each hiding spot is in the sketch (the labels are the living room's own, js/room.js)
const SPOT_MARKS = {
  couch: { x: 186, y: 182, label: "achter de bank" },
  tree: { x: 92, y: 120, label: "onder de boom" },
  stocking: { x: 286, y: 118, label: "in een kerstsok" },
  armchair: { x: 360, y: 178, label: "achter de fauteuil" },
  curtain: { x: 30, y: 150, label: "achter het gordijn" },
  table: { x: 244, y: 166, label: "onder het tafelkleed" },
};

export function spotLabel(spot) {
  return SPOT_MARKS[spot]?.label ?? "";
}

export function roomSketch(found = [], { catchCookies = [] } = {}) {
  const marks = found.map((f, i) => {
    const m = SPOT_MARKS[f.spot] ?? SPOT_MARKS.couch;
    return `<g transform="translate(${m.x} ${m.y})"><circle r="15" fill="#fffaf0" stroke="#b8283f" stroke-width="3"/>
      <text y="6" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="16" fill="#b8283f">${i + 1}</text></g>`;
  }).join("");
  const order = found.map((f) => SPOT_MARKS[f.spot] ?? SPOT_MARKS.couch);
  const path = order.length > 1 ? `<path d="M ${order.map((m) => `${m.x} ${m.y}`).join(" L ")}" fill="none" stroke="#b8283f" stroke-width="2" stroke-dasharray="2 6" stroke-linecap="round" opacity="0.6"/>` : "";
  return `<svg class="bk-art bk-art--room" viewBox="0 0 400 240" role="img" aria-label="Een schets van de woonkamer, met waar ze de cadeaus vond">
    <g filter="url(#bk-rough)" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <!-- floor and wall -->
      <path d="M 6 196 H 394" />
      <path d="M 8 228 Q 120 222 200 226 T 394 224" stroke-width="1.2" opacity="0.5"/>
      <!-- window with curtains -->
      <rect x="18" y="42" width="52" height="70" fill="#dbe8f4"/><path d="M 44 42 V 112 M 18 77 H 70"/>
      <path d="M 12 36 Q 20 120 14 196 L 26 196 Q 24 110 22 36 Z" fill="#e7a2a8"/>
      <!-- the tree -->
      <path d="M 92 52 L 62 112 L 76 112 L 54 158 L 70 158 L 46 192 L 138 192 L 114 158 L 130 158 L 108 112 L 122 112 Z" fill="#b9dcc0"/>
      <path d="M 92 40 l 3 8 l 8 0 l -6 5 l 2 8 l -7 -5 l -7 5 l 2 -8 l -6 -5 l 8 0 Z" fill="#f6d77d"/>
      <!-- the frame and the couch -->
      <rect x="160" y="56" width="58" height="44" fill="#f3ead6"/>
      <path d="M 150 196 V 164 Q 150 148 166 148 H 214 Q 230 148 230 164 V 196" fill="#b7cfe6"/>
      <path d="M 144 196 V 172 Q 144 164 152 164 M 236 196 V 172 Q 236 164 228 164"/>
      <!-- the side table with the lamp -->
      <path d="M 234 196 L 238 156 H 258 L 262 196" fill="#f3ead6"/><path d="M 238 124 H 258 L 264 144 H 232 Z" fill="#fbecc6"/><path d="M 248 144 V 156"/>
      <!-- the fireplace, the stockings, the armchair -->
      <rect x="268" y="102" width="70" height="94" fill="#e6b4a2"/><path d="M 262 100 H 344"/>
      <path d="M 286 196 V 152 Q 303 136 320 152 V 196" fill="#5a3a2a"/>
      <path d="M 296 192 Q 303 160 310 192" fill="#f4a13a" stroke="none"/>
      <path d="M 278 104 V 120 Q 278 126 284 126 H 290 M 300 104 V 122 Q 300 128 306 128 H 312 M 322 104 V 120 Q 322 126 328 126 H 334"/>
      <path d="M 346 196 V 150 Q 346 136 360 136 Q 374 136 374 150 V 196" fill="#e8c27a"/>
      <path d="M 340 196 V 166 Q 340 160 348 160 M 380 196 V 166 Q 380 160 372 160"/>
    </g>
    <!-- Mistletoe, asleep on the armchair, of course -->
    <g transform="translate(360 166)"><ellipse rx="13" ry="7" fill="#7c828c"/><circle cx="-9" cy="-4" r="6" fill="#7c828c"/><path d="M -13 -8 l -1 -6 l 4 4 M -6 -9 l 2 -6 l 1 5" fill="#7c828c" stroke="#7c828c" stroke-width="2"/></g>
    ${path}${marks}
  </svg>`;
}

// ==========================================================================
//  The big present with the question mark, closed or opened (her first
//  present too, in its own paper: paper, lid and ribbon colours)
// ==========================================================================

export function bigPresent({ open = false, paper = "#b8283f", lid = "#c23048", ribbon = "#e2a73a", label = "" } = {}) {
  if (!open) {
    return `<svg class="bk-art bk-art--present" viewBox="0 0 240 230" role="img" aria-label="${escapeAttr(label || "Het grote cadeau met een vraagteken")}">
      <ellipse cx="120" cy="214" rx="96" ry="10" fill="#000" opacity="0.12"/>
      <rect x="34" y="92" width="172" height="120" rx="6" fill="${paper}"/>
      <rect x="26" y="70" width="188" height="34" rx="6" fill="${lid}"/>
      <rect x="108" y="70" width="24" height="142" fill="${ribbon}"/>
      <path d="M 120 70 Q 84 30 72 52 Q 66 70 120 70 Z M 120 70 Q 156 30 168 52 Q 174 70 120 70 Z" fill="${ribbon}" stroke="#b8862f" stroke-width="2"/>
      <g transform="translate(176 120) rotate(12)"><rect x="-22" y="-14" width="44" height="56" rx="6" fill="#fffaf0" stroke="#8a6a44" stroke-width="2"/>
      <text y="32" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="40" fill="#b8283f">?</text></g>
      <path d="M 120 70 Q 140 92 176 108" fill="none" stroke="#8a6a44" stroke-width="1.6"/>
    </svg>`;
  }
  return `<svg class="bk-art bk-art--present" viewBox="0 0 240 230" role="img" aria-label="${escapeAttr(label || "Het grote cadeau, open")}">
    <ellipse cx="120" cy="214" rx="96" ry="10" fill="#000" opacity="0.12"/>
    <path d="M 40 100 L 20 60 L 70 80 Z" fill="#f2e6cf"/><path d="M 200 100 L 222 58 L 168 80 Z" fill="#efe0c4"/>
    <path d="M 60 96 Q 90 40 120 70 Q 150 30 182 96 Z" fill="#fff3f4" opacity="0.9"/>
    <rect x="34" y="92" width="172" height="120" rx="6" fill="${paper}"/>
    <rect x="108" y="92" width="24" height="120" fill="${ribbon}"/>
    <g transform="translate(24 48) rotate(-24)"><rect width="190" height="30" rx="6" fill="${lid}"/><rect x="83" width="24" height="30" fill="${ribbon}"/></g>
    ${[[70, 30, "#ffd166"], [120, 12, "#fff"], [170, 34, "#ffd166"], [196, 70, "#fff"], [46, 66, "#fff"]].map(([x, y, c]) => `<g transform="translate(${x} ${y})" color="${c}">${DOODLES.sparkle}</g>`).join("")}
  </svg>`;
}

// ==========================================================================
//  The party: the lamp off, snow falling inside, the banner
// ==========================================================================

export function partyScene() {
  const flakes = Array.from({ length: 26 }, (_, i) => {
    const x = (i * 53) % 380 + 10;
    const y = (i * 37) % 190 + 8;
    return `<circle cx="${x}" cy="${y}" r="${1.8 + (i % 3)}" fill="#fff" opacity="${0.6 + (i % 4) * 0.1}"/>`;
  }).join("");
  return `<svg class="bk-art bk-art--party" viewBox="0 0 400 220" role="img" aria-label="Het sneeuwt binnen in de woonkamer, onder een spandoek: Vrolijk kerstfeest">
    <rect width="400" height="220" rx="8" fill="#1d2f4d"/>
    <rect width="400" height="220" rx="8" fill="url(#bk-sky)" opacity="0.6"/>
    <path d="M 0 186 Q 100 170 200 182 T 400 176 V 220 H 0 Z" fill="#2a3e5e"/>
    <g opacity="0.95"><path d="M 60 190 L 40 150 L 50 150 L 34 120 L 46 120 L 60 92 L 74 120 L 86 120 L 70 150 L 80 150 Z" fill="#2f7a55"/>
    ${[[52, 140, "#ffd166"], [66, 128, "#c23048"], [58, 166, "#7fc8f8"], [70, 160, "#ffd166"]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="3" fill="${c}"/>`).join("")}</g>
    <g transform="translate(330 150)"><rect x="-40" y="-40" width="80" height="70" fill="#6b3a2a"/><path d="M -24 30 V -8 Q 0 -30 24 -8 V 30" fill="#2a1a10"/>
      <path d="M -10 28 Q -6 0 0 -6 Q 6 0 10 28 Z" fill="#f4a13a"/><path d="M -4 28 Q -2 10 0 6 Q 2 10 4 28 Z" fill="#ffd166"/></g>
    <circle cx="330" cy="166" r="60" fill="url(#bk-glow)" opacity="0.45"/>
    ${flakes}
    <!-- the banner -->
    <path d="M 70 26 Q 200 70 330 26" fill="none" stroke="#e2a73a" stroke-width="2"/>
    ${Array.from({ length: 9 }, (_, i) => {
      const t = (i + 0.5) / 9;
      const x = 70 + 260 * t;
      const y = 26 + 4 * 44 * t * (1 - t);
      const colors = ["#c23048", "#2f7a55", "#e2a73a"];
      return `<path d="M ${x - 12} ${y} L ${x + 12} ${y} L ${x} ${y + 26} Z" fill="${colors[i % 3]}"/>`;
    }).join("")}
    <text x="200" y="128" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="30" fill="#fff6dd">Vrolijk kerstfeest!</text>
  </svg>`;
}

// ==========================================================================
//  The end: the fire, and Mistletoe asleep in front of it
// ==========================================================================

export function fireplace(catMarkup = "") {
  return `<svg class="bk-art bk-art--fire" viewBox="0 0 360 250" aria-hidden="true">
    <rect x="40" y="20" width="280" height="200" fill="url(#bk-bricks)"/>
    <rect x="30" y="12" width="300" height="20" rx="3" fill="#6b4a2f"/>
    <path d="M 100 220 V 120 Q 180 60 260 120 V 220 Z" fill="#2a1a10"/>
    <circle cx="180" cy="190" r="90" fill="url(#bk-glow)" opacity="0.55"/>
    <g transform="translate(180 214)">
      <rect x="-50" y="-8" width="100" height="12" rx="6" fill="#6b3a1e"/><rect x="-40" y="-16" width="80" height="12" rx="6" fill="#7d4524" transform="rotate(-6)"/>
      <path class="bk-flame" d="M -30 -10 C -44 -40 -20 -60 -14 -86 C 0 -60 20 -50 14 -10 Z" fill="#e2682b"/>
      <path class="bk-flame bk-flame--2" d="M -6 -10 C -16 -50 6 -70 12 -100 C 24 -70 40 -46 28 -10 Z" fill="#f4a13a"/>
      <path class="bk-flame bk-flame--3" d="M -10 -10 C -14 -34 2 -44 6 -62 C 14 -44 22 -30 16 -10 Z" fill="#ffd166"/>
    </g>
    <path d="M 20 220 H 340 V 236 H 20 Z" fill="#cfc6b4"/>
    <ellipse cx="180" cy="246" rx="170" ry="8" fill="#000" opacity="0.1"/>
    <!-- stockings on the mantel -->
    ${[[110, "#b8283f"], [180, "#2f7a55"], [250, "#5b8db8"]].map(([x, c]) => `<g transform="translate(${x} 32)"><rect x="-12" y="0" width="24" height="10" rx="3" fill="#f3f6f2"/><path d="M -10 10 H 10 V 34 Q 10 40 16 42 Q 26 46 24 52 Q 22 58 12 58 H -2 Q -10 58 -10 50 Z" fill="${c}"/></g>`).join("")}
    ${catMarkup}
  </svg>`;
}

// ==========================================================================
//  An envelope with a wax seal (the letter goes inside, in the page)
// ==========================================================================

export function envelopeBack() {
  return `<svg class="bk-envelope__back" viewBox="0 0 300 190" aria-hidden="true" preserveAspectRatio="none">
    <rect width="300" height="190" rx="6" fill="#e9d9bb"/>
    <path d="M 0 190 L 150 92 L 300 190 Z" fill="#e2cfab"/>
    <path d="M 0 0 L 150 110 L 300 0 V 190 H 0 Z" fill="#efe1c6"/>
    <path d="M 0 190 L 128 104 M 300 190 L 172 104" stroke="#cdb894" stroke-width="1.5"/>
  </svg>`;
}

export function waxSeal() {
  return `<svg class="bk-seal" viewBox="-30 -30 60 60" aria-hidden="true">
    <path d="M 0 -26 Q 10 -28 16 -20 Q 26 -18 26 -6 Q 30 4 22 12 Q 22 24 8 25 Q 0 30 -9 25 Q -22 26 -23 12 Q -30 2 -25 -8 Q -24 -22 -12 -22 Q -8 -28 0 -26 Z" fill="#a8233a"/>
    <circle r="16" fill="#c23048"/><circle r="16" fill="none" stroke="#8a1a2e" stroke-width="1.5"/>
    <path d="M 0 8 C -12 0 -9 -9 -4 -9 C -2 -9 0 -7 0 -5 C 0 -7 2 -9 4 -9 C 9 -9 12 0 0 8 Z" fill="#8a1a2e"/>
    <path d="M -10 -10 Q -4 -16 4 -15" stroke="#fff" stroke-width="2" fill="none" opacity="0.35" stroke-linecap="round"/>
  </svg>`;
}

// ==========================================================================
//  The family watching on the laptop
// ==========================================================================

export function laptopScene({ hearts = [] } = {}) {
  const floating = (hearts.length ? hearts : ["❤️", "👏", "🎉"]).slice(0, 6);
  return `<svg class="bk-art bk-art--laptop" viewBox="0 0 300 200" role="img" aria-label="De laptop in Rozenburg, waar de familie meekeek">
    <path d="M 40 168 L 60 40 Q 62 30 72 30 H 228 Q 238 30 240 40 L 260 168 Z" fill="#4d5560"/>
    <path d="M 70 46 H 230 L 246 156 H 54 Z" fill="#1d2f4d"/>
    <rect x="98" y="70" width="104" height="66" rx="6" fill="#f6efe1"/>
    <g transform="translate(150 104) scale(0.5)"><path d="M 0 -40 L 20 0 L 0 40 L -20 0 Z" fill="none"/></g>
    <text x="150" y="98" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="13" fill="#b8283f">LIVE</text>
    <circle cx="124" cy="94" r="4" fill="#d8404f"/>
    <text x="150" y="120" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="18" fill="#3b2a1f">Mare speelt!</text>
    <path d="M 20 168 H 280 Q 284 180 272 184 H 28 Q 16 180 20 168 Z" fill="#6b737e"/><rect x="128" y="168" width="44" height="6" rx="3" fill="#4d5560"/>
    ${floating.map((e, i) => `<text x="${60 + i * 38}" y="${26 - (i % 2) * 10}" font-size="22" text-anchor="middle">${e}</text>`).join("")}
  </svg>`;
}

// ==========================================================================
//  Dobbelavond: two score sheets and the dice
// ==========================================================================

function die(x, y, n, color = "#fffaf0", rotate = 0) {
  const pips = {
    1: [[0, 0]], 2: [[-7, -7], [7, 7]], 3: [[-7, -7], [0, 0], [7, 7]], 4: [[-7, -7], [7, -7], [-7, 7], [7, 7]],
    5: [[-7, -7], [7, -7], [0, 0], [-7, 7], [7, 7]], 6: [[-7, -8], [7, -8], [-7, 0], [7, 0], [-7, 8], [7, 8]],
  }[n] ?? [[0, 0]];
  const dark = color === "#fffaf0" ? INK : "#fffaf0";
  return `<g transform="translate(${x} ${y}) rotate(${rotate})"><rect x="-15" y="-15" width="30" height="30" rx="7" fill="${color}" stroke="${INK}" stroke-width="2"/>
    ${pips.map(([px, py]) => `<circle cx="${px}" cy="${py}" r="3" fill="${dark}"/>`).join("")}</g>`;
}

export function diceScene({ worp = null, pienter = null } = {}) {
  const grid = Array.from({ length: 7 * 5 }, (_, i) => {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const colors = ["#7fb069", "#f2c14e", "#5b8db8", "#e07a5f", "#b388c9"];
    const crossed = (i * 7) % 5 < 3;
    return `<rect x="${14 + col * 18}" y="${44 + row * 18}" width="16" height="16" rx="2" fill="${colors[(col + row) % 5]}" opacity="0.75"/>
      ${crossed ? `<path d="M ${17 + col * 18} ${47 + row * 18} l 10 10 M ${27 + col * 18} ${47 + row * 18} l -10 10" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>` : ""}`;
  }).join("");
  const rows = ["#f2c14e", "#5b8db8", "#7fb069", "#e07a5f", "#b388c9"].map((c, r) =>
    `<rect x="12" y="${42 + r * 22}" width="128" height="18" rx="4" fill="${c}" opacity="0.3"/>
     ${Array.from({ length: 6 }, (_, k) => `<rect x="${16 + k * 20}" y="${44 + r * 22}" width="16" height="14" rx="2" fill="#fffdf6" stroke="${c}" stroke-width="1.2"/>
       ${(k + r) % 3 !== 2 ? `<text x="${24 + k * 20}" y="${55 + r * 22}" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="13" fill="${INK}">${((k * 3 + r * 5) % 6) + 1}</text>` : ""}`).join("")}`).join("");
  return `<svg class="bk-art bk-art--dice" viewBox="0 0 380 220" role="img" aria-label="Twee scorebladen en dobbelstenen">
    <g transform="translate(10 18) rotate(-4)">
      <rect width="148" height="150" rx="4" fill="#fffdf6" stroke="#cbbf9f"/><text x="74" y="26" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="13" fill="${INK}">WORP OP WORP</text>
      ${grid}
      <text x="74" y="144" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="17" fill="#b8283f">${worp ? `${worp.throws} worpen` : ""}</text>
    </g>
    <g transform="translate(206 26) rotate(5)">
      <rect width="152" height="160" rx="4" fill="#fffdf6" stroke="#cbbf9f"/><text x="76" y="28" text-anchor="middle" font-family="Grandstander, sans-serif" font-weight="800" font-size="13" fill="${INK}">PIENTER</text>
      ${rows}
      <text x="76" y="156" text-anchor="middle" font-family="Caveat, cursive" font-weight="700" font-size="19" fill="#b8283f">${pienter ? `${pienter.points} punten!` : ""}</text>
    </g>
    ${die(176, 186, 6, "#fffaf0", -12)}${die(214, 200, 3, "#c23048", 18)}${die(148, 206, 5, "#2f7a55", 8)}
  </svg>`;
}

// ==========================================================================
//  The laptop's photos, the kitchen: helpers for the game chapters
// ==========================================================================

/** A plate with her own decorated gingerbread man (the keepsake from the baking game). */
export function cookiePlate(cookieMarkup) {
  const markup = String(cookieMarkup).replaceAll("url(#gingerbread)", "url(#bk-ginger)");
  return `<svg class="bk-art bk-art--cookie" viewBox="110 70 380 470" role="img" aria-label="Haar eigen versierde peperkoekmannetje">
    <circle cx="306" cy="320" r="232" fill="#000" opacity="0.12"/>
    <circle cx="300" cy="312" r="232" fill="#f6f1e7"/>
    <circle cx="300" cy="312" r="214" fill="none" stroke="#5b8db8" stroke-width="6"/>
    <circle cx="300" cy="312" r="200" fill="#fbf8f1"/>
    <g transform="translate(0 -14)">${markup}</g>
  </svg>`;
}

/** Her six cookies on a baking tray. */
export function cookieTray(shapes, { cookieMarkup, decorationsMarkup }) {
  const spots = [[70, 60], [170, 56], [270, 62], [74, 150], [172, 154], [268, 148]];
  const cookies = shapes.slice(0, 6).map((shape, i) => {
    const [x, y] = spots[i];
    return `<g transform="translate(${x} ${y}) rotate(${(i * 17) % 24 - 12}) scale(0.62)">${cookieMarkup(shape, { fill: "#c47c3c", edge: "#7a4318" })}${decorationsMarkup(shape)}</g>`;
  }).join("");
  return `<svg class="bk-art bk-art--tray" viewBox="0 0 340 210" role="img" aria-label="Haar zes zelfgebakken koekjes op de bakplaat">
    <rect x="8" y="8" width="324" height="194" rx="14" fill="#9aa3ad"/><rect x="18" y="18" width="304" height="174" rx="8" fill="#b9c1c9"/>
    <rect x="22" y="22" width="296" height="166" rx="6" fill="#f4ead6"/>
    <path d="M 22 60 H 318 M 22 110 H 318 M 22 160 H 318" stroke="#e2d4b8" stroke-width="1"/>
    ${cookies}
  </svg>`;
}
