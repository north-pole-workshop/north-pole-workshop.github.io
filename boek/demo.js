// ==========================================================================
//  ?demo: the book filled with a made-up evening, to look at before the
//  real one. Nothing is read from or written to her progress. The photos
//  are little drawings; the times are a Christmas Eve (Rozenburg time).
// ==========================================================================

import { config } from "../js/config.js";
import { firstGiftAfter, pauseAfterFirstGift } from "../js/progress.js";
import { head } from "./mistletoe.js";
import { giftNameOf, guessedPresent } from "../js/wishes.js";

const CAT = config.catName ?? "Mistletoe";

const T0 = Date.UTC(2026, 11, 24, 18, 41); // 19:41 in Rozenburg, 14:41 on Bonaire
const at = (minutes, seconds = 0) => T0 + minutes * 60000 + seconds * 1000;
const iso = (t) => new Date(t).toISOString();

// a drawn "photo" (an SVG picture), for the prints and the family's photos
function picture(scene) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300">${scene}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const SNOWY = `<rect width="300" height="300" fill="#2b4a73"/><circle cx="240" cy="60" r="26" fill="#f6eed2"/>
  <path d="M 0 210 Q 150 170 300 210 V 300 H 0 Z" fill="#eef4f9"/>
  ${Array.from({ length: 30 }, (_, i) => `<circle cx="${(i * 47) % 300}" cy="${(i * 31) % 200}" r="${2 + (i % 3)}" fill="#fff" opacity="0.8"/>`).join("")}`;

const PHOTOS = {
  robin: picture(`${SNOWY}<g transform="translate(150 190)"><path d="M -60 20 H 60" stroke="#6b4a2f" stroke-width="8" stroke-linecap="round"/>
    <ellipse cx="0" cy="-10" rx="34" ry="28" fill="#7a5a3a"/><ellipse cx="6" cy="-4" rx="22" ry="18" fill="#e0603f"/><circle cx="20" cy="-34" r="16" fill="#7a5a3a"/>
    <circle cx="25" cy="-37" r="3" fill="#222"/><path d="M 34 -34 L 46 -30 L 34 -28 Z" fill="#e2a73a"/><path d="M -30 -14 L -56 -24 L -34 0 Z" fill="#6b4a2f"/></g>`),
  sleigh: picture(`${SNOWY}<g transform="translate(150 120) rotate(-8)"><path d="M -60 10 H 40 Q 60 10 60 -10" fill="none" stroke="#e2a73a" stroke-width="5"/>
    <path d="M -56 0 V -30 H 30 Q 40 -30 40 -10 V 0 Z" fill="#c23048"/><circle cx="-20" cy="-40" r="12" fill="#f3d9c4"/><path d="M -32 -46 Q -20 -70 -8 -46 Z" fill="#c23048"/>
    <g transform="translate(-120 0)" fill="#8a5a33"><ellipse cx="0" cy="0" rx="20" ry="10"/><path d="M 14 -6 L 24 -22 M 18 -8 L 30 -16" stroke="#8a5a33" stroke-width="3"/><circle cx="20" cy="-6" r="3" fill="#c23048"/></g></g>`),
  tree: picture(`<rect width="300" height="300" fill="#0d2620"/><path d="M 150 40 L 80 260 H 220 Z" fill="#2f7a55"/>
    ${[[120, 150, "#ffd166"], [170, 120, "#c23048"], [150, 200, "#7fc8f8"], [190, 220, "#ffd166"], [110, 230, "#c23048"]].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/>`).join("")}
    <path d="M 150 22 l 8 18 l 20 0 l -16 12 l 6 20 l -18 -12 l -18 12 l 6 -20 l -16 -12 l 20 0 Z" fill="#ffd166"/>`),
  selfie: picture(`<rect width="300" height="300" fill="#f6d9c6"/><rect width="300" height="300" fill="#8fb8d8" opacity="0.4"/>
    <ellipse cx="150" cy="320" rx="120" ry="90" fill="#2f7a55"/><circle cx="150" cy="170" r="70" fill="#e9b99a"/>
    <path d="M 80 150 Q 90 70 150 70 Q 210 70 220 150 Q 210 110 150 110 Q 90 110 80 150 Z" fill="#5a3a22"/>
    <path d="M 76 120 Q 120 20 200 40 Q 236 50 246 96 L 214 104 Q 190 70 150 70 Q 110 76 96 124 Z" fill="#c23048"/><rect x="70" y="112" width="160" height="22" rx="11" fill="#fff"/><circle cx="250" cy="96" r="16" fill="#fff"/>
    <circle cx="126" cy="170" r="7" fill="#2a2d33"/><circle cx="174" cy="170" r="7" fill="#2a2d33"/><path d="M 126 200 Q 150 222 174 200" fill="none" stroke="#7a2a3a" stroke-width="6" stroke-linecap="round"/>
    <circle cx="108" cy="194" r="10" fill="#f2a0a8" opacity="0.6"/><circle cx="192" cy="194" r="10" fill="#f2a0a8" opacity="0.6"/>`),
  cat: picture(`<rect width="300" height="300" fill="#f7eedf"/><g transform="translate(60 50) scale(1.5)">${head({ mood: "happy" })}</g>`),
  family: picture(`<rect width="300" height="300" fill="#3a2416"/><rect y="180" width="300" height="120" fill="#5a3a2a"/>
    <rect x="30" y="170" width="240" height="70" rx="20" fill="#5b8db8"/>
    ${[[80, "#e9b99a", "#3b2a1f"], [130, "#f3d9c4", "#c8902e"], [180, "#e9b99a", "#7a4a2a"], [225, "#d9a27a", "#2a1a10"]].map(([x, skin, hair]) => `<circle cx="${x}" cy="140" r="24" fill="${skin}"/><path d="M ${x - 25} 138 Q ${x} 100 ${x + 25} 138 Q ${x} 120 ${x - 25} 138 Z" fill="${hair}"/><rect x="${x - 22}" y="162" width="44" height="40" rx="14" fill="${["#c23048", "#2f7a55", "#e2a73a", "#7a3b6b"][(x / 50) % 4 | 0]}"/><path d="M ${x - 8} 148 Q ${x} 156 ${x + 8} 148" fill="none" stroke="#7a2a3a" stroke-width="3" stroke-linecap="round"/>`).join("")}
    <text x="150" y="60" text-anchor="middle" font-family="sans-serif" font-size="40">❤️</text>`),
  wave: picture(`<rect width="300" height="300" fill="#2b1a10"/><circle cx="150" cy="150" r="140" fill="#ffd98a" opacity="0.15"/>
    <circle cx="150" cy="150" r="60" fill="#e9b99a"/><path d="M 92 140 Q 100 80 150 80 Q 200 80 208 140 Q 190 100 150 104 Q 110 100 92 140 Z" fill="#9a9a9a"/>
    <circle cx="130" cy="150" r="6" fill="#2a2d33"/><circle cx="170" cy="150" r="6" fill="#2a2d33"/><path d="M 130 176 Q 150 192 170 176" fill="none" stroke="#7a2a3a" stroke-width="5" stroke-linecap="round"/>
    <g transform="translate(236 160) rotate(-20)"><rect x="-14" y="-10" width="28" height="60" rx="12" fill="#e9b99a"/><circle cy="-18" r="18" fill="#e9b99a"/></g>`),
};

// her decorated cookie, as the baking game would keep it (an approximation)
const OUTLINE = "M 272.3 214 A 52 52 0 1 1 327.7 214 Q 332 232 344 232 L 430 232 A 32 32 0 0 1 430 296 L 364 296 L 364 392 L 405 500 A 33 33 0 0 1 339 500 L 312 420 Q 300 410 288 420 L 261 500 A 33 33 0 0 1 195 500 L 236 392 L 236 296 L 170 296 A 32 32 0 0 1 170 232 L 256 232 Q 268 232 272.3 214 Z";
const ICING = `fill="none" stroke="#fffaf0" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"`;
const COOKIE = `<path transform="translate(5 8)" fill="#000" opacity="0.18" d="${OUTLINE}"/>
  <path fill="url(#gingerbread)" stroke="#7a4318" stroke-width="9" stroke-linejoin="round" d="${OUTLINE}"/>
  <ellipse cx="282" cy="148" rx="18" ry="10" fill="#fff" opacity="0.15" transform="rotate(-30 282 148)"/>
  <path d="${OUTLINE}" transform="translate(300 318) scale(0.86 0.9) translate(-300 -318)" ${ICING}/>
  <path d="M 280 184 Q 300 206 320 184" ${ICING}/>
  <g opacity="0.6"><path d="${OUTLINE}" transform="translate(301 320) scale(0.84 0.885) rotate(1.2) translate(-300 -318)" ${ICING} stroke-width="8"/></g>
  ${[[283, 160, 9, "#3b2314"], [317, 160, 9, "#3b2314"], [300, 262, 14, "#c23048"], [300, 310, 14, "#2f7a55"], [300, 358, 14, "#e2a73a"]].map(([x, y, r, c]) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${c}"/><circle cx="${-r * 0.35}" cy="${-r * 0.35}" r="${r * 0.32}" fill="#fff" opacity="0.6"/></g>`).join("")}
  ${Array.from({ length: 40 }, (_, i) => {
    const x = 210 + ((i * 67) % 190);
    const y = 120 + ((i * 89) % 360);
    const colors = ["#c23048", "#2f7a55", "#f2c14e", "#7fc8f8", "#ffffff", "#ffb4a2"];
    return `<g transform="translate(${x} ${y}) rotate(${(i * 47) % 180})"><rect x="-6" y="-2.2" width="12" height="4.4" rx="2.2" fill="${colors[i % 6]}"/></g>`;
  }).filter((_, i) => { const x = 210 + ((i * 67) % 190); const y = 120 + ((i * 89) % 360); return Math.abs(x - 300) < 60 || (y > 236 && y < 290) || (y < 210 && Math.abs(x - 300) < 40); }).join("")}`;

export function demoSources() {
  // the real presents from js/config.js: her first one after two games (if there is one), the rest at the end
  const ORDER = ["bakken", "fotoprinter", "dobbelen", "potten"]; // the order she plays them in this example
  const WON = { bakken: at(19), fotoprinter: at(31), dobbelen: at(46), potten: at(58) };
  const byId = Object.fromEntries(config.presents.map((p) => [p.id, p]));
  const real = ORDER.filter((id) => byId[id]?.real);
  const n = firstGiftAfter();
  const early = n ? ORDER.slice(0, n).filter((id) => real.includes(id)).at(-1) ?? real[0] ?? null : null;
  const giftAt = early ? WON[ORDER[n - 1]] + 120000 : null;
  const pause = early && pauseAfterFirstGift() ? 24 * 60000 : 0;
  // everything after her first present happens a pause later
  const later = (time) => (giftAt && time > giftAt ? time + pause + 4 * 60000 : time);
  const final = real.filter((id) => id !== early);
  // her guess: the thing she really gets from the first one, and something she doesn't get
  const keyOf = (id, real = true) => (byId[id].items.find((item) => item.real === real) ?? byId[id].items[0]).key;
  const guess = [...final.slice(0, 1).map((id) => keyOf(id)), ...ORDER.filter((id) => !real.includes(id)).slice(0, 1).map((id) => keyOf(id, false))];

  const entries = [
    { k: "flight", t: at(0), step: "gate" },
    { k: "flight", t: at(1, 10), step: "takeoff" },
    { k: "flight", t: at(2, 4), step: "landed" },
    { k: "door", t: at(2, 40), step: "knock" },
    { k: "door", t: at(2, 50), step: "inside" },
    { k: "watching", t: at(-3) },
    { k: "found", t: at(3, 31), id: "bakken", spot: "achter de bank" },
    { k: "runaway", t: at(4), n: 1, of: 5 },
    { k: "found", t: at(5, 2), id: "fotoprinter", spot: "onder de boom" },
    { k: "runaway", t: at(6), n: 2, of: 5 },
    { k: "found", t: at(6, 40), id: "dobbelen", spot: "in een kerstsok" },
    { k: "found", t: at(7, 12), id: "potten", spot: "achter de fauteuil" },
    { k: "runaway", t: at(8), n: 3, of: 5 },
    { k: "win", t: at(19), id: "bakken", stars: 3, heading: "Je peperkoekjes zijn klaar!", message: "Elk koekje helemaal zelf gebakken. Vrolijk kerstfeest!" },
    { k: "cheer", t: at(12), text: "Wat een mooie koekjes, Mare!" },
    { k: "runaway", t: at(21), n: 4, of: 5 },
    { k: "photo", t: at(26), title: "Het roodborstje", stars: 3 },
    { k: "photo", t: at(27), title: `${CAT}!`, stars: 3 },
    { k: "photo", t: at(28), title: "De slee voor de maan", stars: 2 },
    { k: "win", t: at(31), id: "fotoprinter", stars: 3, heading: "Je fotomuur is af!", message: "5 foto's geprint met je mini-printer." },
    { k: "family-photo", t: at(33) },
    { k: "cheer", t: at(34), text: "Mooie muts! 😂" },
    { k: "dice-score", t: at(41), name: "Worp op Worp", total: 14, throws: 9 },
    { k: "dice-score", t: at(46), name: "Pienter", total: 52 },
    { k: "win", t: at(46, 20), id: "dobbelen", stars: 2, heading: "Wat een spelavond!", message: "Worp op Worp: alle missies in 9 worpen. Pienter: 52 punten." },
    { k: "cheer", t: at(47), text: "Opa wil een revanche!" },
    { k: "village", t: at(14), built: 1, of: 5, name: "het huisje" },
    { k: "village", t: at(35), built: 2, of: 5, name: "de bakkerij" },
    { k: "runaway", t: at(49), n: 5, of: 5 },
    { k: "runaways-done", t: at(49, 2) },
    { k: "village", t: at(51), built: 3, of: 5, name: "het kerkje" },
    { k: "village", t: at(53), built: 4, of: 5, name: "de molen" },
    { k: "village-done", t: at(55) },
    { k: "win", t: at(58), id: "potten", stars: 3, heading: "Kerst in een pot!", message: "Warme chocolademelk: 3 lagen, op de gram afgewogen en ingepakt." },
    { k: "cheer", t: at(59), text: "We missen je! ❤️" },
    { k: "win", t: at(66), id: "bakken", stars: 3, heading: "Je peperkoekjes zijn klaar!", message: "" },
    { k: "family-photo", t: at(68) },
    { k: "question", t: at(70) },
    { k: "guess", t: at(71, 30), ids: guess },
    { k: "opening", t: at(74) },
    ...final.map((id, i) => ({ k: "unwrap-gift", t: at(75, i * 20), title: byId[id].title, wish: giftNameOf(byId[id]), guessed: guessedPresent(byId[id], guess) })),
    { k: "unveil", t: at(76) },
    { k: "finale", t: at(78) },
    { k: "secret", t: at(81) },
    { k: "letter", t: at(82) },
  ].map((entry) => ({ ...entry, t: later(entry.t) }));
  if (early) {
    entries.push(
      { k: "gift1-opening", t: giftAt + 40000 },
      { k: "gift1-open", t: giftAt + 100000, id: early, wish: giftNameOf(byId[early]) },
      ...(pause ? [
        { k: "pause", t: giftAt + 160000 },
        { k: "cheer", t: giftAt + 9 * 60000, text: "Oma is blij met haar sjaal!" },
        { k: "pause-over", t: giftAt + 160000 + pause, by: "family", minutes: pause / 60000 },
      ] : []),
    );
  }
  entries.sort((a, b) => a.t - b.t);
  const when = (time) => iso(later(time));

  return {
    progress: {
      unwrapped: Object.fromEntries(ORDER.map((id) => [id, when(WON[id])])),
      found: { bakken: iso(at(3, 31)), fotoprinter: iso(at(5, 2)), dobbelen: iso(at(6, 40)), potten: iso(at(7, 12)) },
      ...(early ? { firstGift: { id: early, at: iso(giftAt), go: true, opened: iso(giftAt + 100000), ...(pause ? { pauseOver: iso(giftAt + 160000 + pause) } : {}) } } : {}),
      runaways: { lamp: true, tree: true, window: true, wreath: true, frame: true },
      stars: { bakken: 3, fotoprinter: 3, dobbelen: 2, potten: 3 },
      introSeen: true,
      guess,
      unwrapGo: true,
      revealed: 2026,
      finale: 2026,
      secretSeen: true,
      letterRead: when(at(82)),
    },
    journal: {
      entries,
      counts: {
        cat: 6, globe: 3, lamp: 2, sleigh: 1, album: 2, hug: 3, list: 4,
        "react:❤️": 21, "react:👏": 9, "react:😂": 5, "react:🎉": 4,
        "bake:golden": 4, "bake:dark": 1, "bake:burnt": 1,
        ...(early && pause ? { "sent:❤️": 8, "sent:😍": 5, "sent:😂": 3 } : {}),
      },
      keep: {
        bakken: [{ t: later(at(19)), cookie: COOKIE, shapes: ["star", "person", "tree", "star", "person", "person"], steps: [3, 3, 2, 3] }],
        potten: [{ t: later(at(58)), recipe: "chocolademelk", layers: [{ id: "cacao", grams: 50.2, target: 50 }, { id: "suiker", grams: 74.6, target: 75 }, { id: "marshmallows", grams: 25, target: 25 }] }],
        dobbelen: [{ t: later(at(46)), worp: { throws: 9, points: 14, stars: 3 }, pienter: { points: 52, stars: 2 } }],
        fotoprinter: [{ t: later(at(31)), prints: 5, selfie: "selfie" }],
      },
    },
    prints: [
      { src: PHOTOS.tree, caption: "Testprint" },
      { src: PHOTOS.robin, caption: "Het roodborstje" },
      { src: PHOTOS.cat, caption: `${CAT}!` },
      { src: PHOTOS.sleigh, caption: "De slee voor de maan" },
      { src: PHOTOS.selfie, caption: "Mijn kerst-selfie" },
    ],
    familyPhotos: [
      { src: PHOTOS.family, caption: "Hallo Mare!", t: later(at(33)) },
      { src: PHOTOS.wave, caption: "Opa zwaait", t: later(at(68)) },
    ],
  };
}

/** The family's words, for the example (in the real book: from js/config.js). */
export function demoConfig(config) {
  return {
    ...config,
    reveal: { ...config.reveal, message: config.reveal?.message || "De houten keukenspullen zijn echt voor jou! Ze liggen klaar voor als je weer thuis bent. Dan bakken we samen." },
    secret: { ...config.secret, message: config.secret?.message || "Lieve Mare,\nWat fijn dat je vanavond toch een beetje bij ons was. We hebben zo met je meegeleefd: met elk koekje, elke foto en elke worp.\nWe zijn trots op je, en we missen je. Geniet van Bonaire, en kom snel weer naar huis.\nFijne kerst! Dikke knuffel van iedereen." },
  };
}
