// ==========================================================================
//  "Klik & Print": runs the three steps one after another.
//
//    1. Koppelen   pair the pocket printer (pair.js)
//    2. Fotojacht  photos in the village square (hunt.js)
//    3. Selfie     a Christmas selfie, or not (selfie.js)
//  then her photo wall, and the present is won.
//
//  The first time it's the short version: a quicker pairing (fewer devices
//  nearby, a three-colour code) and two photos, the robin and Mistletoe. "Nog
//  een keer spelen" plays the full version: four colours, and the sleigh in
//  front of the moon as a third photo (game.full, see js/game-kit.js).
//
//  Between the steps a ribbon shows her stars and carries on by itself.
//  Progress is saved after every step and every print, so a reload (or a
//  phone that went to sleep) carries on where she was.
//  In dev mode, ?step=2 or ?step=3 starts at that step.
// ==========================================================================

import { config } from "../../js/config.js";
import { setupKitchen, chefName } from "../kitchen/kitchen.js";
import { showRibbon } from "../../js/game-kit.js";
import { starsOf, saveStars } from "../../js/progress.js";
import { liveEvent } from "../../js/live.js";
import { sfx } from "../../js/audio.js";
import { setupPrinter, makePrint } from "./printer.js";
import { playPair } from "./pair.js";
import { setupViewfinder, playHunt } from "./hunt.js";
import { playSelfie } from "./selfie.js";
import { freeze, develop, testCard } from "./capture.js";

const ID = "fotoprinter";
const SAVE_KEY = "secret-santa-foto";
export const PRINTS_KEY = "secret-santa-prints"; // her prints, for the frames in the living room
const STEPS = [
  { id: "pair", name: "Koppelen" },
  { id: "hunt", name: "Fotojacht" },
  { id: "selfie", name: "Selfie" },
];
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const { game, chef } = setupKitchen(ID);

// Mistletoe wears his Christmas hat here, not his chef's hat
chef.face.querySelector(".chef__hat").innerHTML = `<g transform="translate(0 -2)">
  <path d="M 30 44 Q 38 10 74 8 Q 98 8 110 34 Q 102 30 96 32 Q 88 22 74 24 Q 56 26 52 44 Z" fill="#c23048"/>
  <path d="M 30 44 Q 38 10 74 8 Q 84 8 92 12 Q 70 14 58 30 Q 52 38 50 44 Z" fill="#d8404f" opacity="0.7"/>
  <rect x="24" y="38" width="64" height="13" rx="6.5" fill="#f6efe1"/><circle cx="108" cy="36" r="8" fill="#f6efe1"/></g>`;

// ---------- Mistletoe talking ----------
let talking = 0;

/** Say one line now (stops whatever Mistletoe was in the middle of). */
function say(text, mood = "neutral") {
  talking += 1;
  chef.say(text, mood);
}

/** A few lines in a row, each long enough to read. Resolves when done (or interrupted). */
async function talk(lines, mood = "neutral") {
  const id = (talking += 1);
  for (const line of [].concat(lines)) {
    if (id !== talking) return false;
    const text = typeof line === "string" ? line : line.text;
    chef.say(text, line.mood ?? mood);
    await sleep(Math.min(6000, Math.max(2200, 1100 + text.length * 48)));
  }
  return id === talking;
}

// ---------- saving ----------
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && Date.now() - saved.t < 12 * 60 * 60 * 1000) return saved;
  } catch {
    // start fresh
  }
  return null;
}

function save(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...state, t: Date.now() }));
  } catch {
    // a full storage only means a reload starts this step again
  }
}

function showPhase(name, step) {
  document.body.dataset.phase = name;
  for (const section of document.querySelectorAll(".phase")) section.hidden = true;
  $(`phase-${name === "pair" ? "pair" : name === "wall" ? "wall" : "camera"}`).hidden = false;
  $("step-text").textContent = !step ? "" : innerWidth < 400 ? `${step}/${STEPS.length}` : `Stap ${step} van ${STEPS.length}`;
  if (step) liveEvent("step", { n: step, total: STEPS.length, name: STEPS[step - 1].name });
}

async function stepRibbon(index, result) {
  const next = STEPS[index + 1];
  sfx("chime");
  liveEvent("step-done", { n: index + 1, total: STEPS.length, name: STEPS[index].name, stars: result.stars });
  await showRibbon({
    kicker: `Stap ${index + 1} van ${STEPS.length} klaar!`,
    heading: result.heading,
    stars: result.stars,
    message: result.detail,
    dots: { done: index + 1, total: STEPS.length },
    action: { label: `Verder: ${next.name.toLowerCase()}` },
    auto: 3800,
  });
}

// ==========================================================================
//  Go
// ==========================================================================

const printer = setupPrinter({ say });
const camera = setupViewfinder();
if (game.isDev) window.fotoDev = { camera, printer }; // for testing: fotoDev.camera.lookAt(x, y, zoom)

async function run() {
  await game.arrived; // she tears the wrapping paper open first (and with that tap the game has sound)
  let state = load() ?? { step: 0, pair: null, photos: [], selfie: null };

  // dev: jump to a step, with stand-in prints for the steps before it
  const devStep = Number(new URLSearchParams(location.search).get("step"));
  if (game.isDev && devStep >= 2 && devStep <= 3) {
    state = { step: devStep - 1, pair: { stars: 3, test: { src: await testCard(config.recipientName), caption: "Testprint" } }, photos: [], selfie: null };
    if (devStep === 3) state.photos = (await standInPhotos()).slice(0, game.full ? 3 : 2);
  }

  printer.pile.set([state.pair?.test, ...state.photos].filter(Boolean));

  // ---------- 1. pair the printer ----------
  if (state.step === 0) {
    showPhase("pair", 1);
    const result = await playPair({ printer, say, talk, full: game.full });
    state.pair = { stars: result.stars, test: result.test };
    state.step = 1;
    save(state);
    await stepRibbon(0, result);
    printer.hide();
  }
  printer.led("blue");

  // ---------- 2. the photo hunt ----------
  if (state.step === 1) {
    showPhase("camera", 2);
    const result = await playHunt({
      camera,
      printer,
      say,
      talk,
      full: game.full,
      done: state.photos,
      onPrinted(photo) {
        state.photos = [...state.photos.filter((p) => p.id !== photo.id), photo];
        save(state);
      },
    });
    state.photos = result.photos;
    state.step = 2;
    save(state);
    await stepRibbon(1, result);
  }

  // ---------- 3. a selfie ----------
  if (state.step === 2) {
    showPhase("camera", 3);
    state.selfie = await playSelfie({ camera, printer, say, talk });
    state.step = 3;
    save(state);
  }

  // ---------- her photo wall, and the win ----------
  showPhase("wall", 0);
  const prints = [state.pair?.test, ...state.photos, state.selfie].filter(Boolean);
  await photoWall(prints);
  finish(state, prints);
}

async function photoWall(prints) {
  printer.pile.hide();
  const wall = $("wall");
  const bulbs = document.querySelector(".wall-lights__bulbs");
  bulbs.innerHTML = Array.from({ length: 11 }, (_, k) => {
    const x = 20 + k * 56;
    const y = 14 + Math.sin((k / 10) * Math.PI) * 26 - (k > 5 ? 4 : 0);
    const color = ["#ff6b6b", "#ffd36b", "#7ee0a1", "#7cc6ff"][k % 4];
    return `<circle cx="${x}" cy="${y + 8}" r="6" fill="${color}"/><circle cx="${x}" cy="${y + 8}" r="12" fill="${color}" opacity="0.25"/>`;
  }).join("");
  wall.replaceChildren(...prints.map((p, k) => {
    const holder = document.createElement("div");
    holder.className = "wall__print";
    holder.style.setProperty("--r", `${[-5, 4, -3, 6, -4, 3][k % 6]}deg`);
    holder.style.setProperty("--delay", `${200 + k * 260}ms`);
    holder.append(makePrint(p.src, p.caption));
    return holder;
  }));
  sfx("whoosh");
  setTimeout(() => sfx("sparkle"), 300 + prints.length * 260);
  liveEvent("photo-wall", { count: prints.length });
  await sleep(200 + prints.length * 260);
  await talk(game.full
    ? [{ text: "Kijk eens! Je eigen fotomuur.", mood: "wow" }, { text: "Ik stop ze straks in de fotolijsten in de woonkamer.", mood: "happy" }]
    : [{ text: "Kijk eens, je eigen fotomuur! Ze komen straks in de woonkamer.", mood: "wow" }]);
}

function finish(state, prints) {
  const scores = [state.pair?.stars, ...state.photos.map((p) => p.stars)].filter(Boolean);
  const overall = Math.max(1, Math.round(scores.reduce((a, b) => a + b, 0) / scores.length));
  const before = starsOf(ID);
  saveStars(ID, overall);
  const record = before && overall > before ? " Nieuw record!" : "";
  try {
    localStorage.setItem(PRINTS_KEY, JSON.stringify(prints.map(({ src, caption }) => ({ src, caption }))));
  } catch {
    // the living room just won't show them
  }
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // fine
  }
  const selfie = state.selfie ?? prints[prints.length - 1];
  game.win({
    kicker: `Alle ${STEPS.length} stappen klaar!`,
    heading: "Je fotomuur is af!",
    stars: overall,
    message: `${prints.length} foto's geprint met je mini-printer.${record}`,
    photo: selfie ? { src: selfie.src, caption: selfie.caption } : undefined,
    // for her book (the prints themselves are kept with the living room's photos)
    keepsake: { prints: prints.length, selfie: state.selfie?.kind ?? null },
  });
}

// dev: three quick snapshots of the village instead of the photo hunt
async function standInPhotos() {
  const shots = [
    { id: "roodborstje", caption: "Het roodborstje", view: { x: 800, y: 330, w: 210, h: 315 } },
    { id: "cat", caption: `${chefName}!`, view: { x: 300, y: 450, w: 300, h: 450 } },
    { id: "slee", caption: "De slee voor de maan", view: { x: 1540, y: 40, w: 320, h: 480 } },
  ];
  return Promise.all(shots.map(async (s) => ({ id: s.id, caption: s.caption, stars: 2, src: await develop(freeze($("scene"), s.view)) })));
}

run();
