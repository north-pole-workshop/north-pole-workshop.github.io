// ==========================================================================
//  The shared kitchen: the chef cat, cookies, wooden utensils and helpers.
//
//  The baking game (games/bakken/) uses it like this:
//    import { setupKitchen, ... } from "../kitchen/kitchen.js";
//    const { game, chef, meter } = setupKitchen("bakken");
//
//  It gives you the chef cat (chef.say("Roeren!", "happy")), the progress
//  meter (meter(0.5)), cookie shapes, wooden utensils, pointer helpers and
//  the star rating. Everything is SVG or HTML so the live view mirrors it.
//  A new game can use it too, if you'd like the chef cat in it.
// ==========================================================================

import { config } from "../../js/config.js";
import { setupGame } from "../../js/game-kit.js";
import { fillPhotos, polaroidMarkup } from "../../js/photos.js";
import { starsOf, saveStars } from "../../js/progress.js";
import { sfx } from "../../js/audio.js";

export { sfx, buzz } from "../../js/audio.js";

/** The chef's name (the cat from the living room). */
export const chefName = config.catName ?? "Mistletoe";

export const NS = "http://www.w3.org/2000/svg";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - (1 - t) ** 3;

// ==========================================================================
//  Setup
// ==========================================================================

/** The game (see js/game-kit.js), the chef cat and the progress meter. `id` is the present's id. */
export function setupKitchen(id, options = {}) {
  injectDefs();
  const game = setupGame(id, options);
  const chef = new Chef(document.getElementById("chef"));
  const meterEl = document.getElementById("meter");
  const meter = (value) => meterEl?.style.setProperty("--p", clamp(value).toFixed(3));
  document.body.classList.add("is-ready");
  return { game, chef, meter };
}

// Where her photo (a polaroid) is pinned in each baking step, in stage coordinates
const POLAROID_AT = {
  mix: { x: 206, y: 576, r: -7 },
  roll: { x: 498, y: 104, r: 7 },
  bake: { x: 546, y: 300, r: 7, w: 92, h: 112 },
  decorate: { x: 74, y: 568, r: -9 },
};

/** Pin the photo named `slot` (in config.photos) into the stage's #photo-spot. */
export function pinPhoto(stage, slot, at = POLAROID_AT[slot] ?? { x: 506, y: 112, r: 6 }) {
  const spot = stage.querySelector("#photo-spot");
  if (!spot) return;
  spot.setAttribute("transform", `translate(${at.x} ${at.y}) rotate(${at.r})`);
  spot.setAttribute("pointer-events", "none");
  spot.innerHTML = polaroidMarkup(slot, { w: at.w, h: at.h });
  fillPhotos(stage);
}

/** For a one-step kitchen game: the win ribbon with a star rating, after a short pause. */
export async function finish(game, { heading, stars, detail }) {
  const before = starsOf(game.id);
  saveStars(game.id, stars);
  const best = before && stars > before ? " Nieuw record!" : "";
  sfx("sparkle");
  await sleep(1100);
  game.win({ heading, stars, message: `${detail}${best}`, photo: game.id });
}

/** 3 stars if done within `three` seconds, 2 within `two`, otherwise 1. */
export function starsFor(seconds, three, two) {
  return seconds <= three ? 3 : seconds <= two ? 2 : 1;
}

/** "★★☆" */
export function starText(stars) {
  return "★".repeat(stars) + "☆".repeat(3 - stars);
}

/** "translate(10 20)" -> { x: 10, y: 20 } */
export function parseTranslate(value) {
  const match = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(value ?? "");
  return { x: Number(match?.[1] ?? 0), y: Number(match?.[2] ?? 0) };
}

// ==========================================================================
//  The chef cat
// ==========================================================================

const CHEF_FACE = `
<svg class="chef__face" viewBox="0 0 120 124" aria-hidden="true" data-mood="neutral">
  <g class="chef__ear chef__ear--left"><path d="M 20 58 L 24 24 L 50 44 Z" fill="#6b707a"/><path d="M 26 50 L 29 33 L 43 44 Z" fill="#f2b3bf"/></g>
  <g class="chef__ear chef__ear--right"><path d="M 100 58 L 96 24 L 70 44 Z" fill="#6b707a"/><path d="M 94 50 L 91 33 L 77 44 Z" fill="#f2b3bf"/></g>
  <ellipse cx="60" cy="76" rx="46" ry="40" fill="#7c828c"/>
  <ellipse cx="60" cy="92" rx="21" ry="14" fill="#eef0f2"/>
  <circle cx="34" cy="88" r="7" fill="#f2b3bf" opacity="0.65"/>
  <circle cx="86" cy="88" r="7" fill="#f2b3bf" opacity="0.65"/>
  <g class="chef__eyes chef__eyes--open">
    <circle cx="43" cy="72" r="6" fill="#2a2d33"/><circle cx="77" cy="72" r="6" fill="#2a2d33"/>
    <circle cx="45" cy="70" r="2" fill="#fff"/><circle cx="79" cy="70" r="2" fill="#fff"/>
  </g>
  <g class="chef__eyes chef__eyes--happy" fill="none" stroke="#2a2d33" stroke-width="4" stroke-linecap="round">
    <path d="M 36 74 Q 43 64 50 74"/><path d="M 70 74 Q 77 64 84 74"/>
  </g>
  <g class="chef__eyes chef__eyes--wow">
    <circle cx="43" cy="71" r="9" fill="#fff"/><circle cx="77" cy="71" r="9" fill="#fff"/>
    <circle cx="43" cy="72" r="5" fill="#2a2d33"/><circle cx="77" cy="72" r="5" fill="#2a2d33"/>
  </g>
  <path d="M 55 84 L 65 84 L 60 90 Z" fill="#e3879a"/>
  <g class="chef__mouth chef__mouth--smile" fill="none" stroke="#2a2d33" stroke-width="2.5" stroke-linecap="round">
    <path d="M 51 93 Q 55.5 99 60 93 Q 64.5 99 69 93"/>
  </g>
  <g class="chef__mouth chef__mouth--open">
    <path d="M 51 93 Q 60 110 69 93 Z" fill="#7a2a3a"/><path d="M 55 100 Q 60 105 65 100" fill="#e3879a"/>
  </g>
  <g class="chef__mouth chef__mouth--oops" fill="none" stroke="#2a2d33" stroke-width="2.5" stroke-linecap="round">
    <path d="M 52 98 Q 56 94 60 98 Q 64 102 68 98"/>
  </g>
  <path class="chef__sweat" d="M 98 52 Q 104 62 98 66 Q 92 62 98 52 Z" fill="#8fd0f5"/>
  <g class="chef__whiskers" stroke="#e9ecef" stroke-width="1.8" stroke-linecap="round">
    <path d="M 38 92 L 14 88"/><path d="M 38 96 L 15 99"/><path d="M 82 92 L 106 88"/><path d="M 82 96 L 105 99"/>
  </g>
  <g class="chef__hat">
    <circle cx="42" cy="22" r="15" fill="#ffffff"/><circle cx="60" cy="14" r="17" fill="#ffffff"/><circle cx="78" cy="22" r="15" fill="#ffffff"/>
    <rect x="34" y="22" width="52" height="22" rx="5" fill="#ffffff"/>
    <rect x="34" y="36" width="52" height="8" rx="3" fill="#e6dfd2"/>
  </g>
</svg>`;

export class Chef {
  constructor(root) {
    this.root = root;
    root.classList.add("chef");
    root.innerHTML = `${CHEF_FACE}<div class="chef__bubble" role="status" aria-live="polite"><p class="chef__text"></p></div>`;
    this.face = root.querySelector(".chef__face");
    this.text = root.querySelector(".chef__text");
    this.last = "";
  }

  /** mood: "neutral", "happy", "wow" or "oops" */
  say(text, mood = "neutral") {
    if (text === this.last && this.face.dataset.mood === mood) return;
    this.last = text;
    this.text.textContent = text;
    this.face.dataset.mood = mood;
    this.root.classList.remove("is-talking");
    void this.root.offsetWidth; // restart the little bob
    this.root.classList.add("is-talking");
    // a little chef voice: his trill when he's excited (and now and then when happy),
    // a boing when something's off, and otherwise just the soft pop of the bubble
    const now = performance.now();
    if (mood === "wow" || (mood === "happy" && now - (this.lastTrill ?? -1e9) > 9000)) {
      this.lastTrill = now;
      sfx("mrrp");
    } else if (mood === "oops") {
      sfx("tug");
    } else if (now - (this.lastBubble ?? -1e9) > 700) {
      sfx("bubble");
    }
    this.lastBubble = now;
  }
}

// ==========================================================================
//  Shared SVG paint: wood, dough, tiles... (added once per page)
// ==========================================================================

function injectDefs() {
  if (document.getElementById("kitchen-defs")) return;
  const holder = document.createElementNS(NS, "svg");
  holder.id = "kitchen-defs";
  holder.setAttribute("width", "0");
  holder.setAttribute("height", "0");
  holder.setAttribute("aria-hidden", "true");
  holder.style.position = "absolute";
  holder.innerHTML = `<defs>
    <pattern id="k-wood" width="240" height="72" patternUnits="userSpaceOnUse">
      <rect width="240" height="72" fill="#8f5e38"/>
      <rect y="70" width="240" height="2" fill="#6a4226"/>
      <rect x="160" y="0" width="2" height="70" fill="#6a4226" opacity="0.6"/>
      <path d="M 0 22 Q 60 14 120 24 T 240 20" fill="none" stroke="#a06c43" stroke-width="3" opacity="0.7"/>
      <path d="M 0 48 Q 70 56 140 46 T 240 50" fill="none" stroke="#7d5131" stroke-width="2" opacity="0.6"/>
    </pattern>
    <pattern id="k-board" width="200" height="64" patternUnits="userSpaceOnUse">
      <rect width="200" height="64" fill="#e2b47e"/>
      <path d="M 0 20 Q 50 12 100 22 T 200 18" fill="none" stroke="#d4a16a" stroke-width="3"/>
      <path d="M 0 46 Q 60 54 120 44 T 200 48" fill="none" stroke="#d9a873" stroke-width="2"/>
    </pattern>
    <pattern id="k-flour" width="90" height="90" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="18" r="2.2" fill="#fff" opacity="0.7"/><circle cx="58" cy="9" r="1.6" fill="#fff" opacity="0.6"/>
      <circle cx="74" cy="52" r="2.4" fill="#fff" opacity="0.65"/><circle cx="30" cy="66" r="1.8" fill="#fff" opacity="0.6"/>
      <circle cx="46" cy="38" r="1.2" fill="#fff" opacity="0.5"/>
    </pattern>
    <pattern id="k-tile" width="60" height="60" patternUnits="userSpaceOnUse">
      <rect width="60" height="60" fill="#d9ccb3"/>
      <rect x="2" y="2" width="56" height="56" rx="4" fill="#f1e7d4"/>
    </pattern>
    <radialGradient id="k-dough" cx="0.42" cy="0.38" r="0.7">
      <stop offset="0" stop-color="#d39a5c"/><stop offset="1" stop-color="#a7692f"/>
    </radialGradient>
    <radialGradient id="k-bowl" cx="0.42" cy="0.4" r="0.65">
      <stop offset="0" stop-color="#fbf4e7"/><stop offset="1" stop-color="#d8c6a5"/>
    </radialGradient>
    <linearGradient id="k-pin" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ebc08a"/><stop offset="0.45" stop-color="#cf9659"/><stop offset="1" stop-color="#a66d34"/>
    </linearGradient>
    <linearGradient id="k-metal" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6c727b"/><stop offset="1" stop-color="#454a52"/>
    </linearGradient>
    <radialGradient id="k-oven-glow" cx="0.5" cy="0.55" r="0.6">
      <stop offset="0" stop-color="#ffb35c" stop-opacity="0.95"/><stop offset="1" stop-color="#b8471f" stop-opacity="0.95"/>
    </radialGradient>
    <radialGradient id="k-shine" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.6"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
  </defs>`;
  document.body.prepend(holder);
}

// ==========================================================================
//  Cookies
// ==========================================================================

const SHAPES = {
  person: `
    <circle cx="0" cy="-31" r="17"/>
    <rect x="-17" y="-19" width="34" height="43" rx="13"/>
    <rect x="-43" y="-15" width="86" height="19" rx="9.5"/>
    <rect x="-19" y="8" width="16" height="40" rx="8" transform="rotate(14 -11 10)"/>
    <rect x="3" y="8" width="16" height="40" rx="8" transform="rotate(-14 11 10)"/>`,
  star: `<path d="${starPath(46, 21)}"/>`,
  tree: `<path d="M 0 -48 L 30 -10 L 18 -10 L 42 24 L 9 24 L 9 44 L -9 44 L -9 24 L -42 24 L -18 -10 L -30 -10 Z"/>`,
};

export const SHAPE_NAMES = Object.keys(SHAPES);

/** The six cookie shapes she cut in step 2 of the baking game (or a nice mix if she hasn't). */
export function savedCookieShapes() {
  try {
    const saved = JSON.parse(localStorage.getItem("secret-santa-cookies"));
    if (Array.isArray(saved) && saved.length === 6 && saved.every((s) => SHAPES[s])) return saved;
  } catch {
    // fall through
  }
  return ["person", "star", "tree", "tree", "person", "star"];
}

function starPath(outer, inner) {
  const points = [];
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const r = k % 2 ? inner : outer;
    points.push(`${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}`);
  }
  return `M ${points.join(" L ")} Z`;
}

/**
 * A cookie (about 100 units tall, centred on 0,0).
 *   layers: false  one fill colour
 *   layers: true   raw + golden + dark layers whose opacity follows the
 *                  CSS variables --gold and --burn (used while baking)
 */
export function cookieMarkup(shape, { fill = "#c98a4b", edge = "#7a4a22", layers = false } = {}) {
  const parts = SHAPES[shape] ?? SHAPES.person;
  const edgeLayer = `<g fill="${edge}" stroke="${edge}" stroke-width="7" stroke-linejoin="round">${parts}</g>`;
  if (!layers) return `${edgeLayer}<g fill="${fill}" stroke-linejoin="round">${parts}</g>`;
  return `${edgeLayer}
    <g fill="#e9c393">${parts}</g>
    <g class="c-gold" fill="#c07a3a" style="opacity: var(--gold, 0)">${parts}</g>
    <g class="c-burn" fill="#4f2a12" style="opacity: var(--burn, 0)">${parts}</g>`;
}

/** Little icing and candy details for a finished cookie. */
export function decorationsMarkup(shape) {
  const icing = `fill="none" stroke="#fffaf0" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  if (shape === "star") {
    return `<path d="${starPath(34, 15)}" ${icing}/><circle r="6" fill="#c23048"/>`;
  }
  if (shape === "tree") {
    return `<path d="M -22 -2 L 22 -14 M -30 18 L 30 6" ${icing}/>
      <circle cx="-8" cy="-22" r="4.5" fill="#c23048"/><circle cx="12" cy="2" r="4.5" fill="#f2c14e"/><circle cx="-14" cy="14" r="4.5" fill="#7fc8f8"/>`;
  }
  return `<path d="M -40 -12 q 3 5 6 0 q 3 5 6 0 M 28 -12 q 3 5 6 0 q 3 5 6 0" ${icing}/>
    <path d="M -7 -26 Q 0 -20 7 -26" ${icing}/>
    <circle cx="-6" cy="-34" r="2.6" fill="#3b2314"/><circle cx="6" cy="-34" r="2.6" fill="#3b2314"/>
    <circle cy="-6" r="4" fill="#c23048"/><circle cy="7" r="4" fill="#2f7a55"/>`;
}

// ==========================================================================
//  Wooden utensils (drawn pointing up, the working end at 0,0)
// ==========================================================================

export function spoonMarkup() {
  return `
    <rect x="-9" y="22" width="18" height="200" rx="9" fill="#c8915a"/>
    <rect x="-3" y="40" width="3" height="170" rx="1.5" fill="#b07a44" opacity="0.7"/>
    <circle cx="0" cy="206" r="4" fill="#8a5a30"/>
    <ellipse cx="0" cy="0" rx="26" ry="34" fill="#c8915a"/>
    <ellipse cx="0" cy="-2" rx="18" ry="25" fill="#b07a44"/>
    <ellipse cx="-6" cy="-10" rx="6" ry="9" fill="#d9a870" opacity="0.8"/>`;
}

export function spatulaMarkup() {
  return `
    <rect x="-8" y="40" width="16" height="150" rx="8" fill="#c8915a"/>
    <rect x="-2" y="56" width="3" height="120" rx="1.5" fill="#b07a44" opacity="0.7"/>
    <path d="M -38 -46 H 38 Q 42 -46 42 -40 V 18 Q 42 44 8 46 H -8 Q -42 44 -42 18 V -40 Q -42 -46 -38 -46 Z" fill="#cf9a62"/>
    <rect x="-24" y="-34" width="7" height="52" rx="3.5" fill="#b07a44" opacity="0.6"/>
    <rect x="-3.5" y="-34" width="7" height="52" rx="3.5" fill="#b07a44" opacity="0.6"/>
    <rect x="17" y="-34" width="7" height="52" rx="3.5" fill="#b07a44" opacity="0.6"/>`;
}

// ==========================================================================
//  Pointer helpers
// ==========================================================================

/** Convert a pointer event to the SVG's own coordinates. */
export function toSvg(svg, event) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return { x: 0, y: 0 };
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: point.y };
}

/**
 * Follow one finger (or the mouse) from pointerdown on `target` until it lifts.
 * Handlers get SVG coordinates: onStart(p), onMove(p, start), onEnd(p, start),
 * onTap(p) when it barely moved.
 */
export function track(svg, target, { onStart, onMove, onEnd, onTap }) {
  target.addEventListener("pointerdown", (event) => {
    // an inner element already took this touch (e.g. an ingredient inside the stage)
    if (event.button > 0 || event.kitchenTracked) return;
    const start = toSvg(svg, event);
    if (onStart?.(start, event) === false) return;
    event.kitchenTracked = true;
    event.preventDefault();
    target.setPointerCapture?.(event.pointerId);
    const sx = event.clientX;
    const sy = event.clientY;
    let moved = 0;

    const move = (e) => {
      if (e.pointerId !== event.pointerId) return;
      moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy));
      onMove?.(toSvg(svg, e), start, e);
    };
    const up = (e) => {
      if (e.pointerId !== event.pointerId) return;
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      const end = toSvg(svg, e);
      if (moved < 8 && onTap) onTap(start, e);
      else onEnd?.(end, start, e);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  });
}

/** Animate an SVG element's position (translate/rotate/scale) with requestAnimationFrame. */
export function glide(el, from, to, duration = 400, arc = 0) {
  return new Promise((resolve) => {
    const start = performance.now();
    const step = (now) => {
      const t = clamp((now - start) / duration);
      const e = easeOut(t);
      const x = lerp(from.x, to.x, e);
      const y = lerp(from.y, to.y, e) - arc * 4 * t * (1 - t);
      const r = lerp(from.r ?? 0, to.r ?? 0, e);
      const s = lerp(from.s ?? 1, to.s ?? 1, e);
      el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${s.toFixed(3)})`);
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

/** Add a short-lived SVG element (a puff, a sparkle) that removes itself. */
export function flash(parent, markup, x, y, ms = 900) {
  const g = document.createElementNS(NS, "g");
  g.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  g.innerHTML = markup;
  parent.append(g);
  setTimeout(() => g.remove(), ms);
  return g;
}

export const PUFF = `<g class="k-puff"><circle r="18" fill="#fff" opacity="0.8"/><circle cx="14" cy="-8" r="12" fill="#fff" opacity="0.7"/><circle cx="-12" cy="-6" r="10" fill="#fff" opacity="0.7"/></g>`;
export const SPARKLE = `<g class="k-sparkle"><path d="M 0 -18 Q 2 -2 18 0 Q 2 2 0 18 Q -2 2 -18 0 Q -2 -2 0 -18 Z" fill="#fff7d6"/></g>`;
