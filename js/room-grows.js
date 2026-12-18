// ==========================================================================
//  The living room grows along with her evening. It all follows from her
//  progress (js/progress.js), so it looks the same after a reload and on the
//  family's watch page:
//    - every present she finds hangs something on the tree, from its game: a
//      gingerbread star, a little polaroid, a die, a jar (any other game: a
//      tiny present). The star on top shines brighter as the evening goes on
//    - the fire grows warmer and brighter with every game she plays, and the
//      room gets a warm glow from it
//    - the snow outside gets heavier: more snowflakes, deeper snow, frost on
//      the glass, and outside a snowman gets built, bit by bit
//    - a Christmas card on the mantel for every game she has played
//    - after the big reveal a sprig of mistletoe (maretak!) hangs above the
//      mantel, and at the celebration the cat on the armchair gets a hat
//  The level goes from 0 (just arrived) to 6 (the celebration): one step per
//  game (scaled to four games), one for the reveal and one for the
//  celebration. The gingerbread village is in js/village.js.
// ==========================================================================

import { config } from "./config.js";
import { loadProgress } from "./progress.js";
import { sfx, ambience } from "./audio.js";

const NS = "http://www.w3.org/2000/svg";
const ORNAMENT_SPOTS = [[372, 612], [556, 606], [512, 492], [470, 392], [506, 716], [424, 506]];
const ORNAMENT_NOTES = [8, 6, 9, 7, 5, 10];
const CARD_SPOTS = [1272, 1298, 1324, 1350, 1376, 1402]; // on the mantel shelf
const CARD_COLORS = ["#b8283f", "#2f7a55", "#5b8db8", "#e2a73a", "#7a3b6b", "#c8324a"];

export function setupRoomGrows({ scene }) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const presents = config.presents.slice(0, ORNAMENT_SPOTS.length);

  // ---------- the ornaments and cards, one per present (hidden until it's time) ----------

  const tree = document.getElementById("tree-gifts");
  const mantel = document.getElementById("mantel-cards");
  const ornaments = new Map();
  const cards = new Map();
  presents.forEach((present, i) => {
    const kind = gameOf(present);
    const [x, y] = ORNAMENT_SPOTS[i];
    const o = document.createElementNS(NS, "g");
    o.setAttribute("class", "r-ornament r-gift-ornament r-tappable");
    o.setAttribute("transform", `translate(${x} ${y})`);
    o.dataset.note = String(ORNAMENT_NOTES[i]);
    o.dataset.present = present.id;
    o.innerHTML = `<g class="r-ornament__swing"><circle r="20" fill="transparent" pointer-events="all"/>
      <path d="M 0 -27 V -14" stroke="#c9a06c" stroke-width="1.4"/>${ornamentArt(kind, present)}</g>`;
    tree?.append(o);
    ornaments.set(present.id, o);

    const c = document.createElementNS(NS, "g");
    c.setAttribute("class", "r-card");
    c.setAttribute("transform", `translate(${CARD_SPOTS[i]} 464) rotate(${[-6, 4, -3, 7, -5, 3][i]})`);
    c.dataset.present = present.id;
    c.innerHTML = `<g class="r-card__pop">${cardArt(kind, CARD_COLORS[i % CARD_COLORS.length])}</g>`;
    mantel?.append(c);
    cards.set(present.id, c);
  });

  // ---------- how far her evening is ----------

  function level(p = loadProgress()) {
    const total = config.presents.length || 1;
    const played = config.presents.filter((x) => p.unwrapped[x.id]).length;
    return Math.min(6, Math.round((played / total) * 4) + (p.revealed ? 1 : 0) + (p.finale ? 1 : 0));
  }

  let shown = null; // what was applied last ({ level, hung, cards })

  /** Show the room as far as she is. animate: the changes since last time grow in (fire, snow, cards...). */
  function refresh({ animate = false } = {}) {
    const p = loadProgress();
    const n = level(p);
    if (!animate) scene.classList.add("is-growing-quiet");
    scene.dataset.level = String(n);
    sceneShows("has-maretak", Boolean(p.revealed), document.getElementById("maretak"), animate);
    sceneShows("has-cat-hat", Boolean(p.finale), scene.querySelector(".r-cat__hat"), animate);
    for (const [id, o] of ornaments) show(o, "is-hung", Boolean(p.found[id] || p.unwrapped[id]), animate);
    for (const [id, c] of cards) show(c, "is-up", Boolean(p.unwrapped[id]), animate);
    if (animate && shown !== null && n > shown) sfx("crackle"); // the fire flares up
    shown = n;
    ambience("fire", 0.35 + n * 0.1); // and it crackles a little livelier from now on
    if (!animate) requestAnimationFrame(() => requestAnimationFrame(() => scene.classList.remove("is-growing-quiet")));
    sparkTimer(n);
  }

  // something the whole room shows (a class on #scene); el drops or pops in when it's new
  function sceneShows(cls, on, el, animate) {
    if (scene.classList.contains(cls) === on) return;
    scene.classList.toggle(cls, on);
    if (on && animate && el && !reducedMotion) {
      el.classList.add("is-new");
      setTimeout(() => el.classList.remove("is-new"), 1500);
    }
  }

  function show(el, cls, on, animate) {
    if (el.classList.contains(cls) === on) return;
    el.classList.toggle(cls, on);
    if (on && animate && !reducedMotion) {
      el.classList.add("is-new");
      setTimeout(() => el.classList.remove("is-new"), 1400);
    }
  }

  /**
   * She just found a present: a little light flies from it to the tree, and its ornament
   * appears there (with a tinkle). from: the present's position in the room's units.
   */
  function found(id, from) {
    const o = ornaments.get(id);
    if (!o || o.classList.contains("is-hung")) return;
    const to = ORNAMENT_SPOTS[presents.findIndex((p) => p.id === id)];
    if (reducedMotion || !from || !to) {
      show(o, "is-hung", true, true);
      sfx("sparkle");
      return;
    }
    const spark = document.createElementNS(NS, "g");
    spark.setAttribute("class", "r-tree-spark");
    spark.innerHTML = `<g class="r-tree-spark__y"><circle r="14" fill="url(#r-bulb-glow)"/><circle r="3.4" fill="#fff8dc"/></g>`;
    spark.style.transform = `translateX(${from.x}px)`;
    spark.firstElementChild.style.transform = `translateY(${from.y}px)`;
    scene.append(spark);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      spark.style.transform = `translateX(${to[0]}px)`;
      spark.firstElementChild.style.transform = `translateY(${to[1] - 12}px)`;
    }));
    setTimeout(() => {
      spark.remove();
      show(o, "is-hung", true, true);
      sfx("sparkle");
      setTimeout(() => sfx("note", Number(o.dataset.note)), 160);
    }, 1150);
  }

  // ---------- the fire, once it's really going: a spark now and then ----------

  const sparks = document.getElementById("sparks");
  let sparking = 0;
  function sparkTimer(n) {
    clearInterval(sparking);
    if (n < 4 || reducedMotion || !sparks) return;
    sparking = setInterval(() => {
      if (document.hidden) return;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
        const spark = document.createElementNS(NS, "circle");
        spark.setAttribute("class", "r-spark");
        spark.setAttribute("cx", (1300 + (Math.random() - 0.5) * 50).toFixed(1));
        spark.setAttribute("cy", (712 + Math.random() * 20).toFixed(1));
        spark.setAttribute("r", (1.2 + Math.random() * 1.8).toFixed(1));
        spark.setAttribute("fill", Math.random() < 0.5 ? "#ffd166" : "#ff9b3d");
        spark.style.setProperty("--dx", `${((Math.random() - 0.5) * 60).toFixed(0)}px`);
        spark.style.setProperty("--dy", `${(-(60 + Math.random() * 70)).toFixed(0)}px`);
        spark.style.setProperty("--d", `${(0.8 + Math.random() * 0.6).toFixed(2)}s`);
        sparks.append(spark);
        setTimeout(() => spark.remove(), 1500);
      }
    }, n >= 6 ? 2600 : 4200);
  }

  refresh();
  return { refresh, found, level };
}

// which game a present opens: the folder name (games/bakken/ -> "bakken")
function gameOf(present) {
  return /games\/([^/]+)/.exec(present.game ?? "")?.[1] ?? present.id;
}

// ---------- the drawings (each ornament hangs from y -27, about 26 units big) ----------

function ornamentArt(kind, present) {
  switch (kind) {
    case "bakken": // a gingerbread star with icing
      return `<g transform="translate(0 2)">
        <path d="M 0 -15 L 4.4 -5.6 L 14.5 -4.6 L 6.8 2.2 L 9 12.2 L 0 7 L -9 12.2 L -6.8 2.2 L -14.5 -4.6 L -4.4 -5.6 Z" fill="#c98a4b" stroke="#7a4318" stroke-width="1.4" stroke-linejoin="round"/>
        <path d="M 0 -10.5 L 3 -4 L 9.6 -3.2 L 4.6 1.3 L 6 7.8 L 0 4.4 L -6 7.8 L -4.6 1.3 L -9.6 -3.2 L -3 -4 Z" fill="none" stroke="#fffaf0" stroke-width="1.3" stroke-linejoin="round" stroke-dasharray="2 1.6"/>
        <circle r="2.4" fill="#e84a5f"/></g>`;
    case "fotoprinter": // a little polaroid
      return `<g transform="rotate(-8)">
        <rect x="-11" y="-14" width="22" height="26" rx="1.5" fill="#fbf8f1" stroke="#d9cfbf" stroke-width="0.8"/>
        <rect x="-8" y="-11" width="16" height="15" fill="#5b8db8"/>
        <path d="M -8 4 L -2 -3 L 2 1 L 5 -2 L 8 2 V 4 Z" fill="#f3f6f2"/><circle cx="4" cy="-7" r="2.2" fill="#ffd166"/>
        <rect x="-3" y="-16" width="6" height="4" rx="1" fill="#c9a06c"/></g>`;
    case "dobbelen": // a red die
      return `<g transform="rotate(12)">
        <rect x="-11" y="-12" width="22" height="22" rx="5" fill="#d23a4e" stroke="#9b2235" stroke-width="1.2"/>
        <circle cx="-5" cy="-6" r="2.1" fill="#fff"/><circle cx="5" cy="-6" r="2.1" fill="#fff"/><circle r="2.1" cy="-1" fill="#fff"/>
        <circle cx="-5" cy="4" r="2.1" fill="#fff"/><circle cx="5" cy="4" r="2.1" fill="#fff"/>
        <rect x="-3" y="-15" width="6" height="4" rx="1" fill="#c9a06c"/></g>`;
    case "potten": // a jar with a checked lid (Kerst in een pot)
      return `<g>
        <path d="M -8 -8 H 8 Q 11 -6 11 0 V 9 Q 11 13 7 13 H -7 Q -11 13 -11 9 V 0 Q -11 -6 -8 -8 Z" fill="#cfe6ee" stroke="#8fb6c4" stroke-width="1.1" opacity="0.95"/>
        <path d="M -9 2 H 9 V 9 Q 9 11 7 11 H -7 Q -9 11 -9 9 Z" fill="#e2a73a"/>
        <circle cx="-4" cy="5" r="1.6" fill="#7a4318"/><circle cx="3" cy="7" r="1.6" fill="#7a4318"/><circle cx="5" cy="3.5" r="1.3" fill="#f3e6cf"/>
        <rect x="-10" y="-14" width="20" height="7" rx="2" fill="#c8324a"/>
        <path d="M -6 -14 v 7 M -2 -14 v 7 M 2 -14 v 7 M 6 -14 v 7 M -10 -10.5 h 20" stroke="#fff" stroke-width="1.1" opacity="0.85"/></g>`;
    default: { // a tiny present in its own wrapping
      const color = { cranberry: "#b8283f", frost: "#5b8db8", gold: "#e2a73a", plum: "#7a3b6b", holly: "#2f7a55" }[present.color] ?? "#b8283f";
      return `<g>
        <rect x="-10" y="-8" width="20" height="19" rx="2" fill="${color}"/>
        <rect x="-2" y="-8" width="4" height="19" fill="#f3e6cf"/><rect x="-10" y="0" width="20" height="4" fill="#f3e6cf"/>
        <path d="M 0 -8 q -9 -8 -9 -1 q 0 3 9 1 q 9 2 9 -1 q 0 -7 -9 1 z" fill="#f3e6cf"/></g>`;
    }
  }
}

// a Christmas card standing on the mantel, folded open a little
function cardArt(kind, color) {
  const icon = {
    bakken: `<g transform="translate(0 -13) scale(0.5)"><g fill="#fffaf0"><circle cy="-10" r="5"/><rect x="-5" y="-6" width="10" height="11" rx="3.5"/><rect x="-12" y="-5" width="24" height="5" rx="2.5"/><rect x="-5.5" y="3" width="4.5" height="10" rx="2.2" transform="rotate(14 -3 4)"/><rect x="1" y="3" width="4.5" height="10" rx="2.2" transform="rotate(-14 3 4)"/></g></g>`,
    fotoprinter: `<g transform="translate(0 -13)" fill="#fffaf0"><rect x="-6.5" y="-4" width="13" height="9" rx="1.8"/><rect x="-2.5" y="-6" width="5" height="3" rx="1"/><circle cy="0.5" r="2.6" fill="${color}"/></g>`,
    dobbelen: `<g transform="translate(0 -13) rotate(10)"><rect x="-5.5" y="-5.5" width="11" height="11" rx="2.5" fill="#fffaf0"/><circle cx="-2.5" cy="-2.5" r="1.2" fill="${color}"/><circle r="1.2" fill="${color}"/><circle cx="2.5" cy="2.5" r="1.2" fill="${color}"/></g>`,
    potten: `<g transform="translate(0 -13)"><path d="M -4.5 -4 H 4.5 Q 6 -3 6 0 V 4 Q 6 6 4 6 H -4 Q -6 6 -6 4 V 0 Q -6 -3 -4.5 -4 Z" fill="#fffaf0"/><rect x="-5.5" y="-7" width="11" height="3.5" rx="1" fill="#fffaf0"/></g>`,
  }[kind] ?? `<path transform="translate(0 -13)" d="M 0 -6 L 1.8 -1.9 L 6.2 -1.6 L 2.9 1.2 L 3.8 5.6 L 0 3.3 L -3.8 5.6 L -2.9 1.2 L -6.2 -1.6 L -1.8 -1.9 Z" fill="#fffaf0"/>`;
  return `
    <path d="M -11 0 L -9.5 -27 L 2 -26 L 0.5 0 Z" fill="${color}" opacity="0.6"/>
    <path d="M -3 0 L -1.5 -27.5 L 11 -26.5 L 10.5 0 Z" fill="${color}"/>
    <g transform="translate(4.5 0)">${icon}</g>
    <path d="M 0 -4 h 9" stroke="#fffaf0" stroke-width="1" opacity="0.7" transform="translate(-0.5 0)"/>`;
}
