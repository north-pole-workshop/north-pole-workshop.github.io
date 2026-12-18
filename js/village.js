// ==========================================================================
//  The gingerbread village. The runaway cookies she catches (js/runaways.js)
//  come to build a little village on a baking tray, on the floor by the
//  window. Every cookie she catches is one more builder, and the more
//  builders there are, the faster it goes. They build while she's in the
//  living room (and rest while she plays a game, or while her presents or the
//  pause cover the room), piece by piece: the plan in icing, the walls, the
//  roof, the sweets on top and last the lights.
//
//  Five buildings, one after the other: a cottage, the bakery, a little
//  church, a windmill and a Christmas tree on the square. When it's all done
//  the windmill turns, the chimney smokes and every window is lit (also in
//  the dark at the end of the evening). Tap the village to watch up close.
//
//  How far they got is saved on her phone (localStorage), and the family sees
//  it all on the watch page.
// ==========================================================================

import { loadProgress } from "./progress.js";
import { sfx, buzz } from "./audio.js";
import { liveEvent } from "./live.js";
import { burstFrom } from "./confetti.js";
import { camera } from "./camera.js";

const NS = "http://www.w3.org/2000/svg";
const KEY = "secret-santa-village";
const STAGES = 5;            // per building: the plan, walls, roof, sweets, lights
const WORK_PER_STAGE = 36;   // seconds of work for one builder (five builders: a fifth of that)
const ARRIVAL_WORK = WORK_PER_STAGE; // a new builder brings a piece along: the village grows at once
const PILE = [46, 980];      // where the building materials are (the carriers walk from here)

const BUILDINGS = [
  { id: "huisje", name: "het huisje", x: 92, y: 968, w: 50, h: 28 },
  { id: "bakkerij", name: "de bakkerij", x: 132, y: 912, w: 58, h: 32 },
  { id: "kerkje", name: "het kerkje", x: 226, y: 972, w: 60, h: 30 },
  { id: "molen", name: "de molen", x: 268, y: 914, w: 34, h: 48 },
  { id: "plein", name: "de kerstboom op het pleintje", x: 168, y: 960, w: 34, h: 40 },
];
const TOTAL = BUILDINGS.length * STAGES * WORK_PER_STAGE;

export function setupVillage({ companion }) {
  const anchor = document.getElementById("village-spot");
  if (!anchor) return { welcome() {}, builders: () => 0, built: () => 0 };

  const root = document.createElementNS(NS, "g");
  root.id = "village";
  root.setAttribute("class", "village r-tappable is-quiet");
  root.setAttribute("role", "button");
  root.setAttribute("tabindex", "0");
  root.innerHTML = villageMarkup();
  anchor.replaceWith(root);

  // the lit windows, also in the dark (drawn over the night, like the candles)
  const night = document.getElementById("night");
  const glow = document.createElementNS(NS, "g");
  glow.setAttribute("class", "v-night");
  glow.innerHTML = BUILDINGS.map((b, i) => `<g class="v-night__glow" data-b="${i}">${windowGlows(b)}</g>`).join("");
  night?.append(glow);

  // (drawn back to front, built in the order of BUILDINGS)
  const buildingEls = [...root.querySelectorAll(".v-building")].sort((a, b) => a.dataset.b - b.dataset.b);
  const builderEls = [...root.querySelectorAll(".v-builder")];
  const glowEls = [...glow.querySelectorAll(".v-night__glow")];
  const pile = root.querySelector(".v-pile");
  const sign = root.querySelector(".v-sign");

  let work = load();
  let shownStages = -1;
  let placed = "";   // who stands where (only redrawn when that changes: every change goes to the watch page)
  let last = performance.now();
  let lastSave = 0;

  const builders = () => Math.min(builderEls.length, Object.keys(loadProgress().runaways ?? {}).length);
  const stagesDone = () => Math.min(BUILDINGS.length * STAGES, Math.floor(work / WORK_PER_STAGE));
  const built = () => Math.floor(stagesDone() / STAGES);
  const complete = () => stagesDone() >= BUILDINGS.length * STAGES;

  // ---------- drawing what's there ----------

  function render({ quiet = false } = {}) {
    const done = stagesDone();
    const crew = builders();
    if (done !== shownStages) {
      const before = shownStages;
      shownStages = done;
      buildingEls.forEach((el, b) => {
        const stage = Math.max(0, Math.min(STAGES, done - b * STAGES));
        for (let s = 1; s <= STAGES; s++) el.classList.toggle(`has-${s}`, stage >= s);
        el.classList.toggle("is-done", stage >= STAGES);
        glowEls[b]?.classList.toggle("is-on", stage >= STAGES);
      });
      root.classList.toggle("is-complete", complete());
      if (!quiet && before >= 0) pieceAdded(before, done);
    }
    const where = `${crew}|${Math.floor(done / STAGES)}|${complete()}`;
    if (where !== placed) {
      placed = where;
      // the building they're working on (with its scaffolding), and who stands where
      const busy = crew > 0 && !complete() ? Math.floor(done / STAGES) : -1;
      buildingEls.forEach((el, b) => el.classList.toggle("is-active", b === busy));
      placeBuilders(crew);
    }
    pile.classList.toggle("is-on", crew > 0 && !complete());
    sign.classList.toggle("is-on", crew === 0);
    const text = label();
    if (root.getAttribute("aria-label") !== text) root.setAttribute("aria-label", text);
  }

  // a piece was added (or a building finished, or the whole village)
  function pieceAdded(before, done) {
    const b = Math.min(BUILDINGS.length - 1, Math.floor((done - 1) / STAGES));
    const el = buildingEls[b];
    el.classList.remove("is-puffing");
    void el.getBoundingClientRect();
    el.classList.add("is-puffing");
    setTimeout(() => el.classList.remove("is-puffing"), 800);
    const finished = Math.floor(done / STAGES) > Math.floor(before / STAGES);
    if (finished) {
      const n = Math.floor(done / STAGES);
      if (inView()) {
        sfx("chime");
        burstFrom(el, 26);
      }
      if (complete()) {
        liveEvent("village-done", { total: BUILDINGS.length });
        setTimeout(celebrate, 900);
      } else {
        liveEvent("village", { built: n, total: BUILDINGS.length, name: BUILDINGS[n - 1].name });
      }
    } else if (inView()) {
      sfx("hammer");
    }
  }

  function celebrate() {
    if (inView()) {
      sfx("fanfare");
      buzz([30, 40, 30]);
      burstFrom(root, 70);
    }
    if (!companion.isTalking() && !document.querySelector("dialog[open]") && (inView() || camera.focusedOn(root))) {
      companion.say({ text: "Het peperkoekdorp is af! Kijk, de molen draait en alle lichtjes branden.", mood: "happy" });
    }
  }

  // ---------- the builders ----------

  // who does what: hammering left, carrying, hammering right, on top, carrying too
  const ROLES = ["hammer", "carry", "hammer-right", "top", "carry"];

  function placeBuilders(crew) {
    const done = stagesDone();
    const b = BUILDINGS[Math.min(BUILDINGS.length - 1, Math.floor(done / STAGES))];
    const plaza = BUILDINGS[BUILDINGS.length - 1];
    builderEls.forEach((el, i) => {
      el.classList.toggle("is-here", i < crew);
      const role = complete() ? "party" : ROLES[i];
      let x;
      let y;
      if (role === "party") {
        // all done: a little dance in a row in front of the tree on the square
        x = plaza.x - 46 + i * 19;
        y = plaza.y + 17 + [0, 5, 7, 5, 0][i];
      } else if (role === "hammer") {
        x = b.x - b.w / 2 - 7;
        y = b.y + 2;
      } else if (role === "hammer-right") {
        x = b.x + b.w / 2 + 7;
        y = b.y + 2;
      } else if (role === "top") {
        x = b.x + 4;
        y = b.y - b.h - (b.id === "molen" ? 0 : 2);
      } else {
        [x, y] = PILE;
        const tx = b.x - b.w / 2 - 12;
        const ty = b.y + 4;
        el.style.setProperty("--dx", `${(tx - x).toFixed(0)}px`);
        el.style.setProperty("--dy", `${(ty - y).toFixed(0)}px`);
      }
      el.dataset.role = role;
      el.style.setProperty("--delay", i === 4 ? "-2s" : "0s");
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
  }

  /** A cookie she has just caught comes to help: it pops up by the materials and gets to work. */
  function welcome() {
    const crew = builders();
    const el = builderEls[crew - 1];
    if (el) {
      el.classList.remove("is-arriving");
      void el.getBoundingClientRect();
      el.classList.add("is-arriving");
      setTimeout(() => el.classList.remove("is-arriving"), 900);
      if (inView()) sfx("poof"); // a puff of flour as the new builder lands
    }
    if (!complete()) work = Math.min(TOTAL, work + ARRIVAL_WORK);
    save();
    render();
  }

  // ---------- building, while she's in the room ----------

  // they only build while she can see the room: not while she's in a game (the page is
  // hidden then), nor behind the flight, the front door, her presents or the pause
  const covered = () => document.hidden || Boolean(document.querySelector("dialog[open]"))
    || document.getElementById("door-screen")?.hidden === false || document.getElementById("flight")?.hidden === false;

  function tick() {
    const now = performance.now();
    const dt = Math.min(2, (now - last) / 1000); // (a phone that slept doesn't jump ahead)
    last = now;
    if (covered()) return;
    const crew = builders();
    if (!crew || complete()) return;
    work = Math.min(TOTAL, work + crew * dt);
    if (now - lastSave > 5000) save();
    render();
  }

  function save() {
    lastSave = performance.now();
    try {
      localStorage.setItem(KEY, JSON.stringify({ work: Math.round(work * 10) / 10 }));
    } catch {
      // fine: they carry on from the last save
    }
  }

  function inView() {
    if (document.hidden) return false;
    const r = root.getBoundingClientRect();
    return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
  }

  function label() {
    const crew = builders();
    const n = built();
    if (complete()) return "Het peperkoekdorp is af. Tik om het van dichtbij te bekijken";
    if (!crew) return "Een bakplaat: hier willen de ontsnapte peperkoekmannetjes een dorpje bouwen";
    return `Het peperkoekdorp, ${n} van de ${BUILDINGS.length} huisjes af. Tik om de bouwers van dichtbij te bekijken`;
  }

  // ---------- a closer look ----------

  async function lookClosely() {
    if (camera.focusedOn(root)) {
      camera.release();
      return;
    }
    liveEvent("village-look", { built: built(), builders: builders() });
    const arrived = await camera.focus(root, { measure: root.querySelector(".v-tray"), maxScale: 4.2, pad: 0.05 });
    if (!arrived) return;
    const crew = builders();
    const left = 5 - crew;
    const now = BUILDINGS[Math.min(BUILDINGS.length - 1, built())];
    if (complete()) companion.say({ text: "Het peperkoekdorp is af! Kijk, de molen draait en het kerkje heeft een klokje.", mood: "happy" }, { interrupt: true });
    else if (!crew) companion.say(["Hier willen de ontsnapte peperkoekmannetjes een dorpje bouwen.", "Vang ze maar! Hoe meer je er vangt, hoe sneller het gaat."], { interrupt: true });
    else companion.say([
      `Ze bouwen nu aan ${now.name}. ${crew === 1 ? "Helemaal in zijn eentje!" : `Met z'n ${["", "", "tweeën", "drieën", "vieren", "vijven"][crew]}!`}`,
      left > 0 ? `Vang je er nog ${left === 1 ? "één" : left}, dan gaat het nog sneller.` : null,
    ], { interrupt: true });
  }

  root.addEventListener("click", lookClosely);
  root.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      lookClosely();
    }
  });

  render({ quiet: true });
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("is-quiet")));
  setInterval(tick, 1000);
  addEventListener("pagehide", save);
  document.addEventListener("visibilitychange", () => {
    last = performance.now();
    if (document.hidden) save();
  });

  return {
    welcome,
    builders,
    built,
    total: BUILDINGS.length,
    complete,
    el: root,
  };
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    return Math.max(0, Math.min(TOTAL, Number(saved?.work) || 0));
  } catch {
    return 0;
  }
}

/** How far the village got (for her book): { built, total }. */
export function villageState() {
  const done = Math.min(BUILDINGS.length * STAGES, Math.floor(load() / WORK_PER_STAGE));
  return { built: Math.floor(done / STAGES), total: BUILDINGS.length, names: BUILDINGS.map((b) => b.name) };
}

// ==========================================================================
//  The drawing (in the room's units: the tray lies on the floor in front of
//  the window, roughly x 22-348, y 884-992)
// ==========================================================================

const GB = "#c27a3e";       // gingerbread
const GB_DARK = "#9b5a2a";  // the roofs
const EDGE = "#7a4318";     // outlines
const ICING = "#fffaf0";
const HOLE = "#5a3418";     // a window that isn't lit (yet)
const SWEETS = ["#e84a5f", "#5fbf7f", "#ffd166", "#6fa8dc", "#f28ab2"];

function villageMarkup() {
  const order = [1, 3, 4, 0, 2]; // back to front: bakery, windmill, tree, cottage, church
  return `
    <ellipse cx="186" cy="993" rx="176" ry="12" fill="#000" opacity="0.22"/>
    <path class="v-tray" d="M 58 884 H 312 Q 320 884 322 891 L 348 982 Q 350 992 340 992 H 30 Q 20 992 22 982 L 48 891 Q 50 884 58 884 Z" fill="url(#v-metal)" stroke="#5b636b" stroke-width="2"/>
    <path d="M 64 890 H 306 L 330 980 H 40 Z" fill="#efe4cc"/>
    <path d="M 64 890 H 306 L 310 905 H 60 Z" fill="#000" opacity="0.05"/>
    ${sugar()}
    <g class="v-sign">
      <path d="M 300 975 V 948" stroke="#8a5a2b" stroke-width="2.4"/>
      <rect x="276" y="934" width="48" height="16" rx="2" fill="#f3d9a6" stroke="#8a5a2b" stroke-width="1.6"/>
      <text x="300" y="945.5" text-anchor="middle" class="v-sign__text">Bouwplaats</text>
    </g>
    ${order.map((b) => building(b)).join("")}
    <g class="v-pile">
      <rect x="34" y="972" width="22" height="5" rx="1.5" fill="${GB}" stroke="${EDGE}" stroke-width="1" transform="rotate(-4 45 974)"/>
      <rect x="36" y="967" width="20" height="5" rx="1.5" fill="${GB}" stroke="${EDGE}" stroke-width="1" transform="rotate(3 46 969)"/>
      <circle cx="58" cy="976" r="2.6" fill="${SWEETS[0]}"/><circle cx="62" cy="979" r="2.4" fill="${SWEETS[2]}"/><circle cx="55" cy="980" r="2.2" fill="${SWEETS[1]}"/>
    </g>
    <g class="v-builders">${Array.from({ length: 5 }, (_, i) => builderMarkup(i)).join("")}</g>`;
}

function sugar() {
  // powdered sugar on the paper, like fresh snow
  let dots = "";
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 34; i++) {
    const y = 894 + rand() * 82;
    const t = (y - 890) / 90;
    const x = 64 - 24 * t + rand() * (242 + 48 * t);
    dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(0.8 + rand() * 1.4).toFixed(1)}" fill="#fff" opacity="0.85"/>`;
  }
  return dots;
}

function building(i) {
  const b = BUILDINGS[i];
  const parts = { huisje, bakkerij, kerkje, molen, plein }[b.id](b);
  const scaffold = b.id === "plein" ? "" : `
    <g class="v-scaffold">
      <path d="M ${b.x - b.w / 2 - 4} ${b.y} V ${b.y - b.h - 10} M ${b.x + b.w / 2 + 4} ${b.y} V ${b.y - b.h - 10} M ${b.x - b.w / 2 - 6} ${b.y - b.h * 0.55} H ${b.x + b.w / 2 + 6}" stroke="#d9b27c" stroke-width="1.8" stroke-linecap="round"/>
    </g>`;
  return `
    <g class="v-building v-building--${b.id}" data-b="${i}">
      ${scaffold}
      ${parts}
      <g class="v-puff"><circle cx="${b.x - 10}" cy="${b.y}" r="4"/><circle cx="${b.x + 2}" cy="${b.y + 1}" r="5"/><circle cx="${b.x + 13}" cy="${b.y}" r="3.6"/></g>
    </g>`;
}

// the plan: a base slab and a dotted line of icing where the walls will go
function plan(x, y, w, h) {
  return `<g class="v-s v-s1">
      <rect x="${x - w / 2 - 3}" y="${y - 3}" width="${w + 6}" height="5" rx="2" fill="#b06a33"/>
      <rect class="v-plan" x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" fill="none" stroke="${ICING}" stroke-width="1.7" stroke-dasharray="0.1 4.2" stroke-linecap="round"/>
    </g>`;
}

function win(x, y, w = 9, h = 8) {
  return `<rect class="v-window" x="${x}" y="${y}" width="${w}" height="${h}" rx="1" fill="${HOLE}" stroke="${ICING}" stroke-width="1.2"/>`;
}

function gumdrops(points) {
  return points.map(([x, y], k) => `<circle cx="${x}" cy="${y}" r="2.3" fill="${SWEETS[k % SWEETS.length]}" stroke="#fff" stroke-width="0.5"/>`).join("");
}

function huisje({ x, y, w, h }) {
  const l = x - w / 2;
  const top = y - h;
  return `
    ${plan(x, y, w, h)}
    <g class="v-s v-s2">
      <rect x="${l}" y="${top}" width="${w}" height="${h}" rx="1.5" fill="${GB}" stroke="${EDGE}" stroke-width="1.4"/>
      <path d="M ${x - 6} ${y} v -12 a 6 6 0 0 1 12 0 v 12 z" fill="#6b3a1a"/>
      ${win(l + 4, top + 7)}${win(x + w / 2 - 13, top + 7)}
    </g>
    <g class="v-s v-s3">
      <path d="M ${l - 6} ${top + 2} L ${x} ${top - 24} L ${x + w / 2 + 6} ${top + 2} Z" fill="${GB_DARK}" stroke="${EDGE}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M ${l - 6} ${top + 2} L ${x} ${top - 24} L ${x + w / 2 + 6} ${top + 2}" fill="none" stroke="${ICING}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="${l + 2}" cy="${top + 1}" r="1.6" fill="${ICING}"/><circle cx="${x + w / 2 - 2}" cy="${top + 1}" r="1.6" fill="${ICING}"/>
    </g>
    <g class="v-s v-s4">
      <rect x="${x + 10}" y="${top - 22}" width="7" height="12" fill="${GB}" stroke="${EDGE}" stroke-width="1.2"/>
      <rect x="${x + 9}" y="${top - 24}" width="9" height="3.5" rx="1.5" fill="${ICING}"/>
      ${gumdrops([[x - 20, top - 3], [x - 12, top - 10], [x - 4, top - 17], [x + 8, top - 13], [x + 18, top - 5]])}
      <path d="M ${x + 9} ${y} v -9 a 2.6 2.6 0 0 1 5.2 0" fill="none" stroke="#fff" stroke-width="2"/>
      <path d="M ${x + 9} ${y} v -9 a 2.6 2.6 0 0 1 5.2 0" fill="none" stroke="#e84a5f" stroke-width="2" stroke-dasharray="1.6 1.6"/>
    </g>
    <g class="v-s v-s5">
      <circle cx="${x}" cy="${y - 9}" r="3.6" fill="none" stroke="#2f8a5a" stroke-width="2"/><circle cx="${x}" cy="${y - 5.6}" r="1" fill="#e84a5f"/>
      <g class="v-smoke"><circle cx="${x + 13.5}" cy="${top - 27}" r="2.6"/><circle cx="${x + 13.5}" cy="${top - 27}" r="2.6"/><circle cx="${x + 13.5}" cy="${top - 27}" r="2.6"/></g>
    </g>`;
}

function bakkerij({ x, y, w, h }) {
  const l = x - w / 2;
  const top = y - h;
  return `
    ${plan(x, y, w, h)}
    <g class="v-s v-s2">
      <rect x="${l}" y="${top}" width="${w}" height="${h}" rx="1.5" fill="#cf8a4c" stroke="${EDGE}" stroke-width="1.4"/>
      <rect x="${l + 6}" y="${y - 14}" width="9" height="14" rx="1" fill="#6b3a1a"/>
      ${win(l + 20, y - 17, 22, 11)}
      ${win(l + 8, top + 5, 8, 7)}${win(x + 6, top + 5, 8, 7)}${win(x + w / 2 - 12, top + 5, 8, 7)}
    </g>
    <g class="v-s v-s3">
      <path d="M ${l - 6} ${top + 2} L ${x} ${top - 22} L ${x + w / 2 + 6} ${top + 2} Z" fill="${GB_DARK}" stroke="${EDGE}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M ${l - 6} ${top + 2} L ${x} ${top - 22} L ${x + w / 2 + 6} ${top + 2}" fill="none" stroke="${ICING}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M ${l - 2} ${top + 2} q 4 5 8 0 q 4 5 8 0 q 4 5 8 0 q 4 5 8 0 q 4 5 8 0 q 4 5 8 0 q 4 5 8 0 q 4 5 8 0" fill="none" stroke="${ICING}" stroke-width="1.6"/>
    </g>
    <g class="v-s v-s4">
      <path d="M ${l + 18} ${y - 19} h 26 l 3 5 h -32 z" fill="#e84a5f"/>
      <path d="M ${l + 22} ${y - 19} l -1 5 M ${l + 28} ${y - 19} v 5 M ${l + 34} ${y - 19} v 5 M ${l + 40} ${y - 19} l 1 5" stroke="#fff" stroke-width="2.6"/>
      <path d="M ${x + w / 2} ${top + 10} h 9 v 4" fill="none" stroke="#6b3a1a" stroke-width="1.4"/>
      <circle cx="${x + w / 2 + 9}" cy="${top + 19}" r="5.2" fill="#f3d9a6" stroke="#8a5a2b" stroke-width="1.2"/>
      <path d="M ${x + w / 2 + 6} ${top + 21} c -1 -5 6 -5 6 -1 c 0 3 -6 2 -4 -2 c 1 -2 4 0 3 2" fill="none" stroke="#9b5a2a" stroke-width="1.3"/>
      ${gumdrops([[x - 14, top - 8], [x, top - 17], [x + 14, top - 8]])}
    </g>
    <g class="v-s v-s5">
      <path d="M ${x - 3} ${top - 30} q 3 -4 0 -8 q -3 -4 0 -8" class="v-scent" fill="none" stroke="#fff" stroke-width="1.4" opacity="0.7"/>
    </g>`;
}

function kerkje({ x, y }) {
  // the church: a nave on the right, a tower with a spire on the left
  const nl = x - 14;
  const nr = x + 28;
  const ntop = y - 28;
  const tl = x - 30;
  const tr = x - 12;
  const ttop = y - 52;
  return `
    ${plan(x, y, 60, 30)}
    <g class="v-s v-s2">
      <rect x="${nl}" y="${ntop}" width="${nr - nl}" height="28" rx="1.5" fill="${GB}" stroke="${EDGE}" stroke-width="1.4"/>
      <rect x="${tl}" y="${ttop}" width="${tr - tl}" height="52" rx="1.5" fill="#cf8a4c" stroke="${EDGE}" stroke-width="1.4"/>
      <path d="M ${tl + 4} ${y} v -11 a 5 5 0 0 1 10 0 v 11 z" fill="#6b3a1a"/>
      <circle class="v-window" cx="${x + 7}" cy="${ntop + 11}" r="5" fill="${HOLE}" stroke="${ICING}" stroke-width="1.2"/>
      ${win(nl + 3, ntop + 16, 6, 8)}${win(nr - 9, ntop + 16, 6, 8)}
      <rect class="v-window" x="${tl + 5}" y="${ttop + 7}" width="8" height="10" rx="4" fill="${HOLE}" stroke="${ICING}" stroke-width="1.1"/>
    </g>
    <g class="v-s v-s3">
      <path d="M ${nl - 4} ${ntop + 2} L ${x + 7} ${ntop - 17} L ${nr + 4} ${ntop + 2} Z" fill="${GB_DARK}" stroke="${EDGE}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M ${nl - 4} ${ntop + 2} L ${x + 7} ${ntop - 17} L ${nr + 4} ${ntop + 2}" fill="none" stroke="${ICING}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M ${tl - 3} ${ttop + 2} L ${(tl + tr) / 2} ${ttop - 26} L ${tr + 3} ${ttop + 2} Z" fill="${GB_DARK}" stroke="${EDGE}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M ${tl - 3} ${ttop + 2} L ${(tl + tr) / 2} ${ttop - 26} L ${tr + 3} ${ttop + 2}" fill="none" stroke="${ICING}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <g class="v-s v-s4">
      <path d="M ${(tl + tr) / 2} ${ttop - 33} l 1.6 3.4 l 3.7 0.4 l -2.8 2.5 l 0.8 3.7 l -3.3 -1.9 l -3.3 1.9 l 0.8 -3.7 l -2.8 -2.5 l 3.7 -0.4 z" fill="#ffd166" stroke="#e2a73a" stroke-width="0.6"/>
      <circle cx="${(tl + tr) / 2}" cy="${ttop + 26}" r="4.6" fill="#fffaf0" stroke="${EDGE}" stroke-width="1"/>
      <path d="M ${(tl + tr) / 2} ${ttop + 26} v -3 M ${(tl + tr) / 2} ${ttop + 26} h 2.4" stroke="${EDGE}" stroke-width="0.9" stroke-linecap="round"/>
      ${gumdrops([[x - 2, ntop - 6], [x + 7, ntop - 13], [x + 17, ntop - 6]])}
    </g>
    <g class="v-s v-s5">
      <g class="v-bell"><path d="M ${(tl + tr) / 2 - 3} ${ttop + 15} q 0 -5 3 -5 q 3 0 3 5 z" fill="#ffd166" stroke="#e2a73a" stroke-width="0.6"/></g>
    </g>`;
}

function molen({ x, y }) {
  // a Dutch windmill, of course
  const hub = [x, y - 54];
  const sail = (angle) => `<g transform="rotate(${angle} ${hub[0]} ${hub[1]})">
      <path d="M ${hub[0]} ${hub[1]} V ${hub[1] - 31}" stroke="${GB_DARK}" stroke-width="2.4"/>
      <rect x="${hub[0] + 1.2}" y="${hub[1] - 30}" width="7" height="24" fill="#fffaf0" stroke="${EDGE}" stroke-width="0.8"/>
      <path d="M ${hub[0] + 1.2} ${hub[1] - 24} h 7 M ${hub[0] + 1.2} ${hub[1] - 18} h 7 M ${hub[0] + 1.2} ${hub[1] - 12} h 7 M ${hub[0] + 4.7} ${hub[1] - 30} v 24" stroke="#d9b27c" stroke-width="0.7"/>
    </g>`;
  return `
    ${plan(x, y, 34, 46)}
    <g class="v-s v-s2">
      <path d="M ${x - 17} ${y} L ${x - 12} ${y - 46} H ${x + 12} L ${x + 17} ${y} Z" fill="${GB}" stroke="${EDGE}" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M ${x - 5} ${y} v -10 a 5 5 0 0 1 10 0 v 10 z" fill="#6b3a1a"/>
      <rect class="v-window" x="${x - 4}" y="${y - 32}" width="8" height="9" rx="1" fill="${HOLE}" stroke="${ICING}" stroke-width="1.1"/>
    </g>
    <g class="v-s v-s3">
      <path d="M ${x - 15} ${y - 44} Q ${x - 14} ${y - 62} ${x} ${y - 64} Q ${x + 14} ${y - 62} ${x + 15} ${y - 44} Z" fill="${GB_DARK}" stroke="${EDGE}" stroke-width="1.4"/>
      <path d="M ${x - 15} ${y - 44} H ${x + 15}" stroke="${ICING}" stroke-width="3" stroke-linecap="round"/>
    </g>
    <g class="v-s v-s4">
      <path d="M ${x - 19} ${y - 22} H ${x + 19}" stroke="${GB_DARK}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M ${x - 18} ${y - 22} v 4 M ${x - 9} ${y - 22} v 4 M ${x} ${y - 22} v 4 M ${x + 9} ${y - 22} v 4 M ${x + 18} ${y - 22} v 4" stroke="${GB_DARK}" stroke-width="1.2"/>
      <g class="v-sails">${[45, 135, 225, 315].map(sail).join("")}<circle cx="${hub[0]}" cy="${hub[1]}" r="3" fill="#e84a5f" stroke="#fff" stroke-width="0.8"/></g>
    </g>
    <g class="v-s v-s5"></g>`;
}

function plein({ x, y }) {
  // the square: a little Christmas tree, with candy cane lampposts
  const lamp = (lx, ly) => `
      <path d="M ${lx} ${ly} V ${ly - 22} a 4 4 0 0 1 8 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
      <path d="M ${lx} ${ly} V ${ly - 22} a 4 4 0 0 1 8 0" fill="none" stroke="#e84a5f" stroke-width="2.4" stroke-dasharray="2 2" stroke-linecap="round"/>
      <circle class="v-lamp" cx="${lx + 8}" cy="${ly - 19}" r="2.4" fill="#fff3c4"/>`;
  return `
    <g class="v-s v-s1"><ellipse cx="${x}" cy="${y}" rx="19" ry="4.5" fill="#fff"/></g>
    <g class="v-s v-s2">
      <rect x="${x - 2.5}" y="${y - 8}" width="5" height="8" fill="#6b3a1a"/>
      <path d="M ${x} ${y - 24} L ${x + 15} ${y - 6} H ${x - 15} Z" fill="#2f8a5a" stroke="#1d5e3d" stroke-width="1"/>
    </g>
    <g class="v-s v-s3">
      <path d="M ${x} ${y - 36} L ${x + 12} ${y - 19} H ${x - 12} Z" fill="#3a9a66" stroke="#1d5e3d" stroke-width="1"/>
      <path d="M ${x} ${y - 46} L ${x + 8} ${y - 31} H ${x - 8} Z" fill="#46a873" stroke="#1d5e3d" stroke-width="1"/>
    </g>
    <g class="v-s v-s4">
      <path d="M ${x - 11} ${y - 12} Q ${x} ${y - 8} ${x + 12} ${y - 15} M ${x - 8} ${y - 25} Q ${x} ${y - 21} ${x + 8} ${y - 27}" fill="none" stroke="#e9c46a" stroke-width="1.3"/>
      ${gumdrops([[x - 6, y - 15], [x + 7, y - 10], [x + 3, y - 28]])}
      ${lamp(x - 34, y + 16)}${lamp(x + 30, y + 22)}
    </g>
    <g class="v-s v-s5">
      <circle class="v-twinkle" cx="${x - 4}" cy="${y - 33}" r="1.4" style="--delay:-0.3s"/><circle class="v-twinkle" cx="${x + 5}" cy="${y - 22}" r="1.4" style="--delay:-1.1s"/>
      <circle class="v-twinkle" cx="${x - 9}" cy="${y - 17}" r="1.4" style="--delay:-0.7s"/><circle class="v-twinkle" cx="${x + 10}" cy="${y - 9}" r="1.4" style="--delay:-1.6s"/>
      <path d="M ${x} ${y - 53} l 1.8 3.8 l 4.1 0.5 l -3.1 2.8 l 0.9 4.1 l -3.7 -2.1 l -3.7 2.1 l 0.9 -4.1 l -3.1 -2.8 l 4.1 -0.5 z" fill="#ffd166" stroke="#e2a73a" stroke-width="0.6"/>
    </g>`;
}

// where the windows glow at night, once a building is finished
function windowGlows(b) {
  const spots = {
    huisje: [[b.x - 16, b.y - 17], [b.x + 16, b.y - 17]],
    bakkerij: [[b.x - 3, b.y - 11], [b.x - 13, b.y - 23], [b.x + 13, b.y - 23]],
    kerkje: [[b.x + 7, b.y - 17], [b.x - 21, b.y - 40]],
    molen: [[b.x, b.y - 27]],
    plein: [[b.x, b.y - 28], [b.x - 26, b.y - 3], [b.x + 38, b.y + 3]],
  }[b.id];
  return spots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="url(#r-night-bulb)"/><circle cx="${x}" cy="${y}" r="2.2" fill="#ffe7a3"/>`).join("");
}

function builderMarkup(i) {
  return `
    <g class="v-builder" data-i="${i}">
      <g class="v-move">
        <g class="v-pose">
          <use href="#v-gingerman" x="0" y="0"/>
          <g class="v-hammer"><path d="M 6 -14 L 12 -22" stroke="#8a5a2b" stroke-width="1.6" stroke-linecap="round"/><rect x="9.5" y="-26" width="6.5" height="4" rx="1" fill="#9aa3ab" transform="rotate(-36 12.7 -24)"/></g>
          <g class="v-plank"><rect x="-10" y="-27" width="20" height="4" rx="1.5" fill="#f28ab2" stroke="#fff" stroke-width="0.8"/></g>
        </g>
      </g>
      <g class="v-poof"><circle cx="-6" cy="-6" r="4"/><circle cx="5" cy="-9" r="5"/><circle cx="0" cy="-2" r="4.5"/></g>
    </g>`;
}
