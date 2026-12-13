// ==========================================================================
//  Kerst in een pot: the drawing. Glass storage jars with what's in them,
//  the textures of every ingredient, the scale's LCD digits and the
//  toppings. Everything is SVG, so the family's watch page mirrors it.
// ==========================================================================

import { INGREDIENTS } from "./recipes.js";

export const NS = "http://www.w3.org/2000/svg";

// ---------- What's in the jars: one texture per ingredient (added once per page) ----------

const PATTERNS = {
  cacao: { size: 24, base: "#5b3622", draw: specks([["#7a4b31", 1.4], ["#3f2416", 1.2], ["#6c412a", 1]]) },
  koffie: { size: 22, base: "#33201a", draw: specks([["#4c3125", 1.3], ["#24150f", 1.1], ["#5a3a2b", 0.9]]) },
  suiker: { size: 20, base: "#f6f3ee", draw: crystals("#dfe7ee", "#ffffff", 2) },
  zout: { size: 22, base: "#eef2f5", draw: crystals("#cfd9e0", "#ffffff", 3) },
  bloem: { size: 26, base: "#fbf7ee", draw: specks([["#efe5d2", 1.8], ["#f3ecde", 1.4], ["#e9dec8", 1]]) },
  bruin: { size: 20, base: "#b9824a", draw: crystals("#9a6532", "#d6a46c", 2.2) },
  kaneel: { size: 18, base: "#9a5a2e", draw: specks([["#7d4520", 1.2], ["#b87344", 1.1], ["#8a4f27", 0.9]]) },
  paprika: { size: 18, base: "#c4432c", draw: specks([["#a33322", 1.2], ["#d9604a", 1], ["#b23a26", 0.9]]) },
  rijst: { size: 24, base: "#efe9db", draw: grains("#fffdf6", "#ddd3bd", 2, 5.5) },
  havermout: { size: 26, base: "#cfae73", draw: grains("#ecd5a6", "#b8925a", 4.2, 3.2) },
  choco: { size: 24, base: "#2e180e", draw: drops() },
  marshmallows: { size: 30, base: "#ead0d8", draw: pillows() },
  noten: { size: 32, base: "#5a3820", draw: nuts() },
  cranberries: { size: 24, base: "#6d1222", draw: berries("#c1273d", "#9a1a2e") },
  rozijnen: { size: 22, base: "#24130e", draw: berries("#4d2a20", "#3a1f17") },
  pitten: { size: 20, base: "#34502a", draw: seeds() },
  snoepjes: { size: 26, base: "#efe6dc", draw: candies() },
  macaroni: { size: 30, base: "#d9ae4c", draw: macaroni() },
  linzen: { size: 18, base: "#a95a26", draw: grains("#d0803f", "#9c4f1f", 3.2, 2.4) },
  koffiebonen: { size: 26, base: "#22140d", draw: beans() },
};

/** The size of an ingredient's texture tile (the stream falls by exactly one, so it loops). */
export function patternSize(id) {
  return PATTERNS[id]?.size ?? 24;
}

/** The colour of the top edge of a layer (a little lighter than the texture). */
export const EDGE = {
  cacao: "#7a4b31", koffie: "#4c3125", suiker: "#ffffff", zout: "#ffffff", bloem: "#ffffff", bruin: "#d6a46c",
  kaneel: "#b87344", paprika: "#d9604a", rijst: "#fffdf6", havermout: "#ecd5a6", choco: "#5a3320", marshmallows: "#fff7fa",
  noten: "#c08550", cranberries: "#d9384f", rozijnen: "#5a3326", pitten: "#86a853", snoepjes: "#ffffff", macaroni: "#f4d47e",
  linzen: "#d0803f", koffiebonen: "#5a3522",
};

/** <defs> with every texture, once per page. */
export function injectPotDefs() {
  if (document.getElementById("pot-defs")) return;
  const holder = document.createElementNS(NS, "svg");
  holder.id = "pot-defs";
  holder.setAttribute("width", "0");
  holder.setAttribute("height", "0");
  holder.setAttribute("aria-hidden", "true");
  holder.style.position = "absolute";
  const patterns = Object.entries(PATTERNS).map(([id, p]) =>
    `<pattern id="p-${id}" width="${p.size}" height="${p.size}" patternUnits="userSpaceOnUse"><rect width="${p.size}" height="${p.size}" fill="${p.base}"/>${p.draw(p.size, hash(id))}</pattern>`).join("");
  holder.innerHTML = `<defs>${patterns}
    <linearGradient id="pot-glass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.34"/><stop offset="0.18" stop-color="#ffffff" stop-opacity="0.06"/>
      <stop offset="0.75" stop-color="#ffffff" stop-opacity="0.03"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.22"/>
    </linearGradient>
    <linearGradient id="pot-steel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f1f3f5"/><stop offset="0.5" stop-color="#cdd3d8"/><stop offset="1" stop-color="#aeb5bc"/>
    </linearGradient>
    <linearGradient id="pot-bamboo" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e6c48d"/><stop offset="1" stop-color="#b98d52"/>
    </linearGradient>
    <linearGradient id="pot-gold" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f3d27e"/><stop offset="1" stop-color="#b8862f"/>
    </linearGradient>
    <linearGradient id="pot-light" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff4c8" stop-opacity="0.9"/><stop offset="1" stop-color="#fff4c8" stop-opacity="0"/>
    </linearGradient>
    <pattern id="pot-gingham" width="20" height="20" patternUnits="userSpaceOnUse">
      <rect width="20" height="20" fill="#f6e9e4"/><rect width="10" height="20" fill="#c23048" opacity="0.55"/><rect width="20" height="10" fill="#c23048" opacity="0.55"/>
    </pattern>
  </defs>`;
  document.body.prepend(holder);
}

// small deterministic random numbers, so a texture looks the same everywhere
function hash(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function specks(kinds) {
  return (size, rnd) => {
    let out = "";
    for (let i = 0; i < 9; i++) {
      const [color, r] = kinds[i % kinds.length];
      out += `<circle cx="${(rnd() * size).toFixed(1)}" cy="${(rnd() * size).toFixed(1)}" r="${r}" fill="${color}"/>`;
    }
    return out;
  };
}

function crystals(shade, shine, s) {
  return (size, rnd) => {
    let out = "";
    for (let i = 0; i < 10; i++) {
      const x = (rnd() * size).toFixed(1);
      const y = (rnd() * size).toFixed(1);
      out += `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${i % 3 ? shade : shine}" transform="rotate(${Math.round(rnd() * 90)} ${x} ${y})"/>`;
    }
    return out;
  };
}

function grains(fill, edge, rx, ry) {
  return (size, rnd) => {
    let out = "";
    const step = size / 3;
    for (let i = 0; i < 9; i++) {
      const x = ((i % 3) + 0.5) * step + (rnd() - 0.5) * step * 0.6;
      const y = (Math.floor(i / 3) + 0.5) * step + (rnd() - 0.5) * step * 0.6;
      out += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${edge}" stroke-width="0.8" transform="rotate(${Math.round(rnd() * 180)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
    }
    return out;
  };
}

function drops() {
  return () => `
    <path d="M 6 2 Q 10 8 10 11 A 4 4 0 0 1 2 11 Q 2 8 6 2 Z" fill="#5a3320"/><circle cx="5" cy="10" r="1.2" fill="#7b4a31"/>
    <path d="M 18 9 Q 22 15 22 18 A 4 4 0 0 1 14 18 Q 14 15 18 9 Z" fill="#4c2a1a"/><circle cx="17" cy="17" r="1.2" fill="#6e4129"/>
    <path d="M 8 14 Q 12 20 12 23 A 4 4 0 0 1 4 23 Q 4 20 8 14 Z" fill="#553019" transform="rotate(30 8 19)"/>
    <path d="M 19 0 Q 23 6 23 8 A 3.5 3.5 0 0 1 16 8 Q 16 6 19 0 Z" fill="#5a3320" transform="rotate(-25 19 4)"/>`;
}

function pillows() {
  return () => `
    <rect x="2" y="3" width="12" height="10" rx="4" fill="#fffafc"/><rect x="15" y="1" width="12" height="10" rx="4" fill="#f9c4d3"/>
    <rect x="8" y="15" width="12" height="10" rx="4" fill="#fdf2f6"/><rect x="20" y="17" width="10" height="9" rx="4" fill="#fffafc"/>
    <rect x="-4" y="17" width="10" height="9" rx="4" fill="#f9c4d3"/>
    <rect x="4" y="5" width="4" height="2" rx="1" fill="#ffffff" opacity="0.9"/>`;
}

function nuts() {
  return () => `
    <path d="M 3 8 Q 3 1 10 2 Q 17 1 16 9 Q 16 15 9 15 Q 3 15 3 8 Z" fill="#a8703f"/><path d="M 9 3 Q 7 8 9 14 M 5 7 Q 7 8 6 11 M 13 6 Q 11 9 13 12" stroke="#7a4a24" stroke-width="1" fill="none"/>
    <ellipse cx="24" cy="10" rx="6" ry="5" fill="#c08550"/><ellipse cx="22" cy="8" rx="2" ry="1.3" fill="#d9a06b"/>
    <path d="M 14 20 Q 14 15 21 16 Q 28 16 27 22 Q 27 28 20 28 Q 14 28 14 20 Z" fill="#b57a45"/><path d="M 20 17 Q 18 22 20 27" stroke="#7a4a24" stroke-width="1" fill="none"/>
    <ellipse cx="6" cy="24" rx="5.5" ry="4.5" fill="#9b6436"/>`;
}

function berries(main, dark) {
  return () => `
    <path d="M 2 6 Q 4 1 9 3 Q 13 6 10 10 Q 6 12 3 10 Z" fill="${main}"/><path d="M 5 5 Q 7 7 6 9" stroke="${dark}" stroke-width="1" fill="none"/>
    <path d="M 13 12 Q 16 8 20 11 Q 23 15 19 18 Q 14 19 13 15 Z" fill="${dark}"/>
    <path d="M 4 15 Q 7 12 10 15 Q 12 19 8 21 Q 3 21 4 15 Z" fill="${main}"/>
    <path d="M 15 1 Q 19 -1 21 3 Q 22 7 17 7 Q 13 6 15 1 Z" fill="${main}"/><circle cx="17" cy="3" r="1" fill="#fff" opacity="0.4"/>`;
}

function seeds() {
  return () => `
    <ellipse cx="5" cy="5" rx="4" ry="2.2" fill="#6d8f43" transform="rotate(30 5 5)"/><ellipse cx="14" cy="8" rx="4" ry="2.2" fill="#85a852" transform="rotate(-20 14 8)"/>
    <ellipse cx="8" cy="14" rx="4" ry="2.2" fill="#7a9c4a" transform="rotate(70 8 14)"/><ellipse cx="16" cy="17" rx="4" ry="2.2" fill="#6d8f43" transform="rotate(10 16 17)"/>`;
}

function candies() {
  return () => `
    <circle cx="6" cy="6" r="4.6" fill="#d23a3a"/><circle cx="4.6" cy="4.6" r="1.3" fill="#ffffff" opacity="0.6"/>
    <circle cx="18" cy="8" r="4.6" fill="#2f9a5a"/><circle cx="16.6" cy="6.6" r="1.3" fill="#ffffff" opacity="0.6"/>
    <circle cx="11" cy="18" r="4.6" fill="#ffffff" stroke="#e6dccf" stroke-width="0.8"/><path d="M 8 18 L 14 18" stroke="#d23a3a" stroke-width="1.6"/>
    <circle cx="23" cy="21" r="4.4" fill="#d23a3a"/><circle cx="2" cy="22" r="4.2" fill="#2f9a5a"/>`;
}

function macaroni() {
  return () => `
    <path d="M 3 8 Q 8 1 15 6" stroke="#f4d47e" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M 3 8 Q 8 1 15 6" stroke="#d9b24f" stroke-width="1" fill="none"/>
    <path d="M 16 18 Q 22 12 27 19" stroke="#f0cd72" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M 4 22 Q 9 27 14 22" stroke="#f4d47e" stroke-width="5" fill="none" stroke-linecap="round"/>`;
}

function beans() {
  return () => `
    <ellipse cx="7" cy="7" rx="5.5" ry="4" fill="#5a3522" transform="rotate(30 7 7)"/><path d="M 4 5 Q 7 7 10 9" stroke="#2a1911" stroke-width="1.2" fill="none"/>
    <ellipse cx="19" cy="9" rx="5.5" ry="4" fill="#4d2d1c" transform="rotate(-20 19 9)"/><path d="M 15 10 Q 19 9 23 8" stroke="#2a1911" stroke-width="1.2" fill="none"/>
    <ellipse cx="12" cy="19" rx="5.5" ry="4" fill="#5a3522" transform="rotate(80 12 19)"/><path d="M 12 15 Q 12 19 12 23" stroke="#2a1911" stroke-width="1.2" fill="none"/>`;
}

// ==========================================================================
//  Jars
// ==========================================================================

// every jar a little different: its lid and its label
const LIDS = ["clip", "bamboo", "screw", "clip", "bamboo", "screw-dark"];
const LABELS = ["kraft", "chalk", "white", "kraft", "white", "chalk"];

/** The body of a jar standing on 0,0 (its bottom), `w` wide and `h` tall. */
export function jarBodyPath(w, h, { neck = 0.78, shoulder = 0.16 } = {}) {
  const hw = w / 2;
  const nw = (w * neck) / 2;
  const top = -h;
  const neckH = h * 0.06;
  const sh = h * shoulder;
  const r = Math.min(16, w * 0.14);
  return `M ${-nw} ${top} L ${-nw} ${top + neckH} Q ${-hw} ${top + neckH} ${-hw} ${top + neckH + sh} L ${-hw} ${-r} Q ${-hw} 0 ${-hw + r} 0 L ${hw - r} 0 Q ${hw} 0 ${hw} ${-r} L ${hw} ${top + neckH + sh} Q ${hw} ${top + neckH} ${nw} ${top + neckH} L ${nw} ${top} Z`;
}

function lidMarkup(style, w, h) {
  const nw = (w * 0.78) / 2;
  const top = -h;
  if (style === "clip") {
    return `
      <rect x="${-nw - 3}" y="${top - 5}" width="${nw * 2 + 6}" height="7" rx="3" fill="#e8762c"/>
      <path d="M ${-nw - 2} ${top - 5} Q 0 ${top - 5 - w * 0.2} ${nw + 2} ${top - 5} Z" fill="#e6f1f5" fill-opacity="0.55" stroke="#ffffff" stroke-opacity="0.8" stroke-width="2"/>
      <path d="M ${-nw * 0.55} ${top - 9 - w * 0.08} L ${-nw - 4} ${top + h * 0.1} M ${nw * 0.55} ${top - 9 - w * 0.08} L ${nw + 4} ${top + h * 0.1}" stroke="#9aa3ab" stroke-width="2.4" fill="none"/>`;
  }
  if (style === "bamboo") {
    return `<rect x="${-nw - 4}" y="${top - 14}" width="${nw * 2 + 8}" height="16" rx="4" fill="url(#pot-bamboo)"/>
      <path d="M ${-nw} ${top - 9} H ${nw}" stroke="#a87c45" stroke-width="1.2" opacity="0.6"/>`;
  }
  const fill = style === "screw-dark" ? "#2f3437" : "url(#pot-gold)";
  return `<rect x="${-nw - 3}" y="${top - 13}" width="${nw * 2 + 6}" height="15" rx="3" fill="${fill}"/>
    ${[...Array(7)].map((_, i) => `<rect x="${(-nw + (i + 0.5) * ((nw * 2) / 7) - 1).toFixed(1)}" y="${top - 11}" width="2" height="11" fill="#000" opacity="0.15"/>`).join("")}`;
}

function labelMarkup(style, text, w, h) {
  const lw = w * 0.86;
  const lines = text.split("\n");
  const lh = lines.length > 1 ? 50 : 34;
  const y = -h * 0.52 - lh / 2;
  const paper = style === "chalk" ? "#2c3330" : style === "white" ? "#fbf8f1" : "#d9b98b";
  const ink = style === "chalk" ? "#f4f1e8" : "#3a2717";
  const edge = style === "white" ? `<rect x="${-lw / 2 + 3}" y="${y + 3}" width="${lw - 6}" height="${lh - 6}" rx="3" fill="none" stroke="#c23048" stroke-width="1.4"/>` : "";
  const size = Math.min(26, (lw * 1.5) / Math.max(...lines.map((l) => l.length)) + 6);
  return `<g class="jar__label">
    <rect x="${-lw / 2}" y="${y}" width="${lw}" height="${lh}" rx="${style === "chalk" ? 4 : 6}" fill="${paper}"/>${edge}
    ${lines.map((line, i) => `<text x="0" y="${(y + lh / 2 + (i - (lines.length - 1) / 2) * size * 0.84 + size * 0.32).toFixed(1)}" font-size="${size.toFixed(1)}" fill="${ink}">${line}</text>`).join("")}
  </g>`;
}

/**
 * A storage jar with an ingredient in it, standing on 0,0.
 *   jarMarkup("cacao", { index: 2 })
 * The lid and label differ by `index`; `fill` is how full it is (0-1).
 */
export function jarMarkup(id, { index = 0, fill = 0.72, uid = `${id}-${index}` } = {}) {
  const ing = INGREDIENTS[id];
  const small = ing.small;
  const w = small ? 66 : 104;
  const h = small ? 84 : 128;
  const lid = small ? "screw-dark" : LIDS[index % LIDS.length];
  const label = LABELS[(index + (small ? 1 : 0)) % LABELS.length];
  const body = jarBodyPath(w, h);
  const contentTop = -h * fill;
  return `
    <ellipse cx="0" cy="2" rx="${w * 0.54}" ry="${small ? 5 : 8}" fill="#000" opacity="0.22"/>
    <clipPath id="jar-clip-${uid}"><path d="${body}" transform="translate(0 -3) scale(0.94 0.96)"/></clipPath>
    <path d="${body}" fill="#dfeef4" fill-opacity="0.22"/>
    <g clip-path="url(#jar-clip-${uid})">
      <rect x="${-w / 2}" y="${contentTop}" width="${w}" height="${-contentTop + 4}" fill="url(#p-${id})"/>
      <path d="M ${-w / 2} ${contentTop + 1} Q ${-w / 4} ${contentTop - 4} 0 ${contentTop} T ${w / 2} ${contentTop}" stroke="${EDGE[id] ?? "#fff"}" stroke-width="2.5" fill="none" opacity="0.7"/>
    </g>
    <path d="${body}" fill="url(#pot-glass)" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2.6"/>
    <rect x="${-w / 2 + 8}" y="${-h * 0.78}" width="${small ? 5 : 7}" height="${h * 0.62}" rx="3.5" fill="#ffffff" opacity="0.45"/>
    ${lidMarkup(lid, w, h)}
    ${labelMarkup(label, ing.label, w, h)}`;
}

/** Height of a jar (for placing things on or above it). */
export function jarHeight(id) {
  return INGREDIENTS[id].small ? 84 : 128;
}

// ==========================================================================
//  The big gift jar (on the scale, then wrapped up), 172 wide, 230 tall
// ==========================================================================

export const GIFT = { w: 172, h: 230, inner: { left: -78, right: 78, bottom: -8, top: -214 } };

/**
 * The gift jar: its glass, the layers inside (#layers, clipped to the glass),
 * the stream that pours in (#stream, behind the front of the glass), and its
 * hinged glass lid: tipped back while she fills it, shut at the end (.is-closed).
 */
export function giftJarMarkup() {
  const { w, h } = GIFT;
  const body = jarBodyPath(w, h, { neck: 0.82, shoulder: 0.1 });
  const nw = (w * 0.82) / 2;
  const top = -h;
  return `
    <ellipse cx="0" cy="3" rx="${w * 0.56}" ry="10" fill="#000" opacity="0.25"/>
    <!-- the lid, flipped open on its hinge at the back (it stands up behind the jar's mouth) -->
    <g class="gift-lid gift-lid--open">
      <g transform="rotate(76 ${nw - 6} ${top - 6})">
        <ellipse cx="0" cy="${top - 9}" rx="${nw + 3}" ry="12" fill="#dcebf1" fill-opacity="0.6" stroke="#ffffff" stroke-opacity="0.9" stroke-width="2.4"/>
        <ellipse cx="0" cy="${top - 5}" rx="${nw}" ry="6" fill="none" stroke="#e8762c" stroke-width="4"/>
      </g>
      <path d="M ${nw + 9} ${top + 8} L ${nw - 2} ${top - 18}" stroke="#9aa3ab" stroke-width="3" fill="none"/>
    </g>
    <clipPath id="gift-clip"><path d="${body}" transform="translate(0 -4) scale(0.92 0.965)"/></clipPath>
    <path d="${body}" fill="#dfeef4" fill-opacity="0.2"/>
    <g clip-path="url(#gift-clip)"><g id="layers"></g></g>
    <g id="stream" class="stream"></g>
    <path d="${body}" fill="url(#pot-glass)" stroke="#ffffff" stroke-opacity="0.75" stroke-width="3"/>
    <rect x="${-w / 2 + 11}" y="${-h * 0.8}" width="9" height="${h * 0.66}" rx="4.5" fill="#ffffff" opacity="0.4"/>
    <rect x="${w / 2 - 20}" y="${-h * 0.55}" width="5" height="${h * 0.3}" rx="2.5" fill="#ffffff" opacity="0.28"/>
    <rect x="${-nw - 4}" y="${top - 6}" width="${nw * 2 + 8}" height="8" rx="3" fill="#e8762c"/>
    <!-- the lid, shut, with the wire clip snapped over it -->
    <g class="gift-lid gift-lid--closed">
      <path d="M ${-nw - 3} ${top - 5} Q 0 ${top - 5 - w * 0.2} ${nw + 3} ${top - 5} Z" fill="#e6f1f5" fill-opacity="0.6" stroke="#ffffff" stroke-opacity="0.9" stroke-width="2.4"/>
      <path d="M ${-nw * 0.5} ${top - 5 - w * 0.15} L ${-nw - 7} ${top + 12} M ${nw * 0.5} ${top - 5 - w * 0.15} L ${nw + 7} ${top + 12}" stroke="#9aa3ab" stroke-width="3" fill="none"/>
      <path d="M ${-nw * 0.5} ${top - 5 - w * 0.15} Q 0 ${top - 12 - w * 0.2} ${nw * 0.5} ${top - 5 - w * 0.15}" stroke="#9aa3ab" stroke-width="3" fill="none"/>
    </g>
    <g class="gift-wrap"></g>`;
}

/** A layer's shape: from its top edge (with a little heap in the middle) down to the jar's bottom. */
export function layerPath(top, heap = 0, wobble = 0) {
  const { left, right, bottom } = GIFT.inner;
  const mid = (left + right) / 2;
  const q1 = left + (right - left) * 0.25;
  const q3 = left + (right - left) * 0.75;
  return `M ${left - 4} ${bottom + 12} L ${left - 4} ${(top + wobble).toFixed(1)} Q ${q1} ${(top - wobble - heap * 0.45).toFixed(1)} ${mid} ${(top - heap).toFixed(1)} Q ${q3} ${(top - heap * 0.45 + wobble).toFixed(1)} ${right + 4} ${(top - wobble).toFixed(1)} L ${right + 4} ${bottom + 12} Z`;
}

// ==========================================================================
//  The scale's LCD: seven-segment digits, like a real kitchen scale
// ==========================================================================

const CELL = { w: 30, h: 52, t: 7, gap: 1.6, step: 38 };
const DIGITS = {
  0: "abcdef", 1: "bc", 2: "abged", 3: "abgcd", 4: "fgbc", 5: "afgcd", 6: "afgedc", 7: "abc", 8: "abcdefg", 9: "abcdfg", "-": "g", " ": "", E: "afged", r: "eg",
};

function hSeg(x0, x1, y, t) {
  const h = t / 2;
  return `M ${x0} ${y} L ${x0 + h} ${y - h} L ${x1 - h} ${y - h} L ${x1} ${y} L ${x1 - h} ${y + h} L ${x0 + h} ${y + h} Z`;
}

function vSeg(x, y0, y1, t) {
  const h = t / 2;
  return `M ${x} ${y0} L ${x + h} ${y0 + h} L ${x + h} ${y1 - h} L ${x} ${y1} L ${x - h} ${y1 - h} L ${x - h} ${y0 + h} Z`;
}

function segments(ox) {
  const { w, h, t, gap } = CELL;
  const l = ox + t / 2;
  const r = ox + w - t / 2;
  const top = t / 2;
  const mid = h / 2;
  const bot = h - t / 2;
  return {
    a: hSeg(l + gap, r - gap, top, t),
    b: vSeg(r, top + gap, mid - gap, t),
    c: vSeg(r, mid + gap, bot - gap, t),
    d: hSeg(l + gap, r - gap, bot, t),
    e: vSeg(l, mid + gap, bot - gap, t),
    f: vSeg(l, top + gap, mid - gap, t),
    g: hSeg(l + gap, r - gap, mid, t),
  };
}

const CELLS = 4; // "999.9" fits; the point sits after the third digit

/** The path of the lit segments for a reading like 412.6 (always one decimal). */
export function lcdPath(value) {
  const text = Number.isFinite(value) ? Math.min(999.9, Math.max(-99.9, value)).toFixed(1).replace(".", "") : "Err";
  const chars = text.padStart(CELLS, " ").slice(-CELLS).split("");
  let d = "";
  chars.forEach((char, i) => {
    const segs = segments(i * CELL.step);
    for (const s of DIGITS[char] ?? "") d += segs[s];
  });
  // the decimal point
  const px = 2 * CELL.step + CELL.w + 2;
  return `${d}M ${px} ${CELL.h - 7} h 6 v 6 h -6 Z`;
}

/** "- - - -": what the display shows for a moment while it zeroes. */
export function lcdDashes() {
  let d = "";
  for (let i = 0; i < CELLS; i++) d += segments(i * CELL.step).g;
  return d;
}

/** Every segment faintly (an LCD's unlit segments still show a little). */
export function lcdGhostPath() {
  let d = "";
  for (let i = 0; i < CELLS; i++) d += Object.values(segments(i * CELL.step)).join("");
  return d;
}

export const LCD_WIDTH = (CELLS - 1) * CELL.step + CELL.w;
export const LCD_HEIGHT = CELL.h;

// ==========================================================================
//  Toppings for the finished jar
// ==========================================================================

export const TOPPINGS = {
  zuurstok: {
    name: "de zuurstok",
    tucked: "translate(-58 -132) rotate(-14) scale(0.72)",
    markup: `<path d="M 0 0 L 0 -120 Q 0 -150 -24 -150 Q -46 -150 -46 -128" stroke="#ffffff" stroke-width="16" fill="none" stroke-linecap="round"/>
      <path d="M 0 0 L 0 -120 Q 0 -150 -24 -150 Q -46 -150 -46 -128" stroke="#d6283e" stroke-width="16" fill="none" stroke-linecap="round" stroke-dasharray="10 12"/>
      <path d="M -4 -10 L -4 -118" stroke="#ffffff" stroke-width="3" opacity="0.5"/>`,
  },
  kaneelstok: {
    name: "het kaneelstokje",
    tucked: "translate(-56 -160) rotate(-24) scale(0.66)",
    markup: `<rect x="-11" y="-120" width="22" height="120" rx="8" fill="#8a4a22"/><rect x="-11" y="-120" width="22" height="120" rx="8" fill="none" stroke="#6a3517" stroke-width="2"/>
      <path d="M -5 -116 Q 4 -60 -5 -4" stroke="#b06a36" stroke-width="3" fill="none"/>
      <g transform="translate(14 -122)"><path d="M 0 -18 L 5 -6 L 18 -6 L 8 2 L 12 15 L 0 7 L -12 15 L -8 2 L -18 -6 L -5 -6 Z" fill="#7a3e1c" stroke="#5a2a10" stroke-width="1.5"/><circle r="4" fill="#c9884e"/></g>`,
  },
  vormpje: {
    name: "het uitsteekvormpje",
    tucked: "translate(-52 -138) rotate(-12) scale(0.62)",
    markup: `<g transform="translate(0 -60)"><path d="M 0 -46 L 13 -16 L 46 -14 L 21 8 L 29 40 L 0 23 L -29 40 L -21 8 L -46 -14 L -13 -16 Z" fill="none" stroke="#c8ccd2" stroke-width="9" stroke-linejoin="round"/>
      <path d="M 0 -46 L 13 -16 L 46 -14 L 21 8 L 29 40 L 0 23 L -29 40 L -21 8 L -46 -14 L -13 -16 Z" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round" opacity="0.7"/></g>
      <path d="M 0 -20 Q 6 -6 0 0" stroke="#c23048" stroke-width="4" fill="none"/>`,
  },
};

// ==========================================================================
//  How tall each layer is: by volume, filling the jar to about 84%
// ==========================================================================

// roughly how much room a gram takes (fluffy marshmallows lots, salt very little)
const BULK = {
  cacao: 1.6, suiker: 1, marshmallows: 6, choco: 1.3, kaneel: 1.5, havermout: 2.4, noten: 1.8, cranberries: 1.5,
  pitten: 1.7, bloem: 1.6, bruin: 1.1, zout: 0.9, snoepjes: 1.4,
};
const MIN_LAYER = 7; // even 1 gram of salt shows as a thin line

/** Units of height per gram for each layer of a recipe: { id: unitsPerGram }. */
export function layerScale(layers) {
  const { top, bottom } = GIFT.inner;
  const room = (bottom - top) * 0.84;
  const raw = layers.map(({ id, grams }) => Math.max(MIN_LAYER, grams * (BULK[id] ?? 1.4)));
  const total = raw.reduce((a, b) => a + b, 0);
  const scale = room / total;
  return Object.fromEntries(layers.map(({ id, grams }, i) => [id, (raw[i] * scale) / grams]));
}

/** A small finished jar for the cookbook (its layers, a gingham cap and a bow). */
export function miniJarMarkup(layers, uid, { cap = true } = {}) {
  const { w, h } = GIFT;
  const body = jarBodyPath(w, h, { neck: 0.82, shoulder: 0.1 });
  const perGram = layerScale(layers);
  let y = GIFT.inner.bottom;
  const bands = layers.map(({ id, grams }) => {
    const height = perGram[id] * grams;
    const top = y - height;
    const band = `<rect x="-90" y="${top.toFixed(1)}" width="180" height="${(height + 1).toFixed(1)}" fill="url(#p-${id})"/>
      <path d="M -90 ${top.toFixed(1)} Q -40 ${(top - 3).toFixed(1)} 0 ${top.toFixed(1)} T 90 ${top.toFixed(1)}" stroke="${EDGE[id]}" stroke-width="2" fill="none" opacity="0.6"/>`;
    y = top;
    return band;
  }).join("");
  const nw = (w * 0.82) / 2;
  return `
    <ellipse cx="0" cy="3" rx="${w * 0.56}" ry="10" fill="#000" opacity="0.2"/>
    <clipPath id="mini-clip-${uid}"><path d="${body}" transform="translate(0 -4) scale(0.92 0.965)"/></clipPath>
    <path d="${body}" fill="#dfeef4" fill-opacity="0.25"/>
    <g clip-path="url(#mini-clip-${uid})">${bands}</g>
    <path d="${body}" fill="url(#pot-glass)" stroke="#ffffff" stroke-opacity="0.8" stroke-width="3"/>
    <rect x="${-w / 2 + 11}" y="${-h * 0.8}" width="9" height="${h * 0.66}" rx="4.5" fill="#ffffff" opacity="0.4"/>
    ${cap ? capMarkup(nw, -h) : ""}`;
}

/** The gingham cloth over the lid and a red bow on the neck. */
export function capMarkup(nw, top) {
  return `${clothMarkup(nw, top)}${bowMarkup(0, top + 22)}`;
}

/** A gingham cloth draped over the lid. */
export function clothMarkup(nw, top) {
  return `<path d="M ${-nw - 26} ${top + 26} Q ${-nw - 14} ${top - 26} 0 ${top - 34} Q ${nw + 14} ${top - 26} ${nw + 26} ${top + 26}
      Q ${nw + 12} ${top + 18} ${nw} ${top + 30} Q ${nw * 0.5} ${top + 18} 0 ${top + 30} Q ${-nw * 0.5} ${top + 18} ${-nw} ${top + 30} Q ${-nw - 12} ${top + 18} ${-nw - 26} ${top + 26} Z"
      fill="url(#pot-gingham)" stroke="#a82438" stroke-width="1.5"/>`;
}

/** A red ribbon round the neck with a bow at x, y. */
export function bowMarkup(x, y, width = 150) {
  return `
    <rect x="${x - width / 2}" y="${y - 6}" width="${width}" height="12" rx="3" fill="#c23048"/>
    <rect x="${x - width / 2}" y="${y - 6}" width="${width}" height="4" rx="2" fill="#ffffff" opacity="0.25"/>
    <path d="M ${x} ${y} Q ${x - 40} ${y - 34} ${x - 44} ${y - 6} Q ${x - 42} ${y + 16} ${x} ${y} Z" fill="#d6283e" stroke="#9e1d2f" stroke-width="2"/>
    <path d="M ${x} ${y} Q ${x + 40} ${y - 34} ${x + 44} ${y - 6} Q ${x + 42} ${y + 16} ${x} ${y} Z" fill="#d6283e" stroke="#9e1d2f" stroke-width="2"/>
    <path d="M ${x - 4} ${y + 4} L ${x - 22} ${y + 42} L ${x - 10} ${y + 36} L ${x - 4} ${y + 46} Z M ${x + 4} ${y + 4} L ${x + 24} ${y + 40} L ${x + 12} ${y + 35} L ${x + 8} ${y + 46} Z" fill="#c23048"/>
    <rect x="${x - 9}" y="${y - 9}" width="18" height="18" rx="6" fill="#b01f36"/>`;
}

/** A kraft paper gift tag on a string, with up to three lines of handwriting. */
export function tagMarkup(lines) {
  return `
    <g class="tag__swing">
    <path d="M 0 0 Q 6 18 2 34" stroke="#8a6a44" stroke-width="2" fill="none"/>
    <g transform="translate(2 34) rotate(8)">
      <path d="M -62 0 L -46 -16 L 46 -16 L 62 0 L 62 ${18 + lines.length * 27} L -62 ${18 + lines.length * 27} Z" fill="#d9b98b" stroke="#b9935f" stroke-width="2"/>
      <circle cx="0" cy="-5" r="5" fill="#f4ead8" stroke="#b9935f" stroke-width="1.5"/>
      <g class="tag__ink">${lines.map((line, i) => `<text class="tag__text${i === 0 ? " tag__text--big" : ""}" x="0" y="${26 + i * 27}"${line.length > (i === 0 ? 9 : 11) ? ` textLength="108" lengthAdjust="spacingAndGlyphs"` : ""}>${line}</text>`).join("")}</g>
    </g>
    </g>`;
}
