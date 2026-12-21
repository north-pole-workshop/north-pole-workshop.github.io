// ==========================================================================
//  "Dobbelavond": runs the evening from the box to the last die.
//
//    the deluxe box   tap it open: the board and the dice tray come out
//    1. Worp op Worp  together with Mistletoe, with a mission card (worp.js)
//       the eraser    she wipes the board clean, and it flips over
//    2. Pienter       two rounds, the silver tray, chain reactions (pienter.js)
//  then the present is won.
//
//  The first time it's a shorter evening: two missions on the card and one
//  round of Pienter. "Nog een keer spelen" plays the full one (game.full).
//
//  After round 1 her result is saved, so a reload carries on with round 2.
//  Dev mode: ?dev&step=2 starts at round 2; ?dev&seed=7 makes the dice
//  repeatable; window.dobbelDev has handles for testing.
// ==========================================================================

import { setupKitchen, chefName } from "../kitchen/kitchen.js";
import { showRibbon } from "../../js/game-kit.js";
import { starsOf, saveStars } from "../../js/progress.js";
import { liveEvent } from "../../js/live.js";
import { sfx, buzz } from "../../js/audio.js";
import { Tray } from "./dice.js";
import { playWorp } from "./worp.js";
import { playPienter, pienterMarkup } from "./pienter.js";

const ID = "dobbelen";
const SAVE_KEY = "secret-santa-dobbelen";
const STEPS = [
  { id: "worp", name: "Worp op Worp" },
  { id: "pienter", name: "Pienter" },
];
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const params = new URLSearchParams(location.search);

const { game, chef } = setupKitchen(ID);

// Mistletoe in his Christmas hat (as in the photo game)
chef.face.querySelector(".chef__hat").innerHTML = `<g transform="translate(0 -2)">
  <path d="M 30 44 Q 38 10 74 8 Q 98 8 110 34 Q 102 30 96 32 Q 88 22 74 24 Q 56 26 52 44 Z" fill="#c23048"/>
  <path d="M 30 44 Q 38 10 74 8 Q 84 8 92 12 Q 70 14 58 30 Q 52 38 50 44 Z" fill="#d8404f" opacity="0.7"/>
  <rect x="24" y="38" width="64" height="13" rx="6.5" fill="#f6efe1"/><circle cx="108" cy="36" r="8" fill="#f6efe1"/></g>`;

// ---------- Mistletoe talking ----------
let talking = 0;

// the speech bubble keeps one height (so the board never jumps); long lines get a smaller font
function speak(text, mood) {
  chef.root.dataset.len = text.length > 66 ? "long" : text.length > 46 ? "mid" : "short";
  chef.say(text, mood);
}

function say(text, mood = "neutral") {
  talking += 1;
  speak(text, mood);
}

async function talk(lines, mood = "neutral") {
  const id = (talking += 1);
  for (const line of [].concat(lines)) {
    if (id !== talking) return false;
    const text = typeof line === "string" ? line : line.text;
    speak(text, line.mood ?? mood);
    await sleep(Math.min(5200, Math.max(2000, 900 + text.length * 45)));
  }
  return id === talking;
}

// ---------- dice that can be repeated in dev mode (?seed=) ----------
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = game.isDev && params.has("seed") ? seeded(Number(params.get("seed")) || 1) : Math.random;

// ---------- the table ----------
const tray = new Tray($("bak"));
for (const label of document.querySelectorAll("[data-cat-name]")) label.textContent = chefName;
$("cat-board").setAttribute("aria-label", `Het bord van ${chefName}`);
tray.random = random;
const buttons = { throw: $("btn-throw"), reroll: $("btn-reroll"), done: $("btn-done"), pass: $("btn-pass") };

/** Wait until she throws: the big button, or a tap on the felt. */
function waitThrow(label = "Gooien") {
  buttons.throw.textContent = label;
  buttons.throw.hidden = false;
  $("bak").classList.add("is-ready");
  return new Promise((resolve) => {
    const go = () => {
      buttons.throw.hidden = true;
      buttons.throw.onclick = null;
      $("bak-felt").onclick = null;
      $("bak").classList.remove("is-ready");
      sfx("shake");
      buzz(12);
      resolve();
    };
    buttons.throw.onclick = go;
    $("bak-felt").onclick = go;
  });
}

/**
 * Make the board fit the screen: the boxes are as big as fits across (CSS);
 * if the page then runs off the bottom, they shrink until it doesn't.
 */
function fit() {
  const body = document.body;
  const pienter = body.dataset.game === "pienter";
  const prop = pienter ? "--pbox" : "--cell";
  const probe = document.querySelector(pienter ? "#face-pienter .p-box" : "#face-worp .cell");
  if (!probe || probe.offsetParent === null) return;
  body.style.removeProperty("--cell");
  body.style.removeProperty("--pbox");
  const rows = pienter ? 5.4 : 7.92; // box heights in the board's height
  const screen = () => Math.round(window.visualViewport?.height ?? innerHeight);
  for (let k = 0; k < 4; k++) {
    const over = document.documentElement.scrollHeight - screen();
    if (over <= 1) break;
    const size = probe.getBoundingClientRect().height;
    const next = Math.max(pienter ? 22 : 21, size - over / rows - 0.6);
    if (next >= size - 0.3) break;
    body.style.setProperty(prop, `${next.toFixed(1)}px`);
  }
  tray.relayout();
}

let fitTimer = 0;
const refit = () => {
  clearTimeout(fitTimer);
  fitTimer = setTimeout(fit, 150);
};
addEventListener("resize", refit);
window.visualViewport?.addEventListener("resize", refit);
document.fonts?.ready.then(refit);

/** The corner of the bar: "Potje 1 · worp 3" (on a phone just "worp 3"; the board says which game). */
function stat(text) {
  $("step-text").textContent = innerWidth < 440 ? text.replace(/^Potje \d · /, "").replace(/^Potje (\d) van 2$/, "$1/2") : text;
}

const state = {};
const dev = {};
const ctx = { tray, say, talk, stat, random, buttons, waitThrow, dev, state, fit, full: game.full };

if (game.isDev) {
  // for tests: dobbelDev.worp = [[...6 values], ...] queues throws; dobbelDev.pienter = { y: [3, 5], ... } queues dice
  window.dobbelDev = { state, tray, worp: [], pienter: {} };
  dev.nextWorp = () => window.dobbelDev.worp.shift();
  dev.nextPienter = (d) => window.dobbelDev.pienter[d]?.shift();
}

// ---------- saving between the two rounds ----------
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (saved && Date.now() - saved.t < 12 * 60 * 60 * 1000) return saved;
  } catch {
    // start fresh
  }
  return null;
}

function save(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, t: Date.now() }));
  } catch {
    // fine: a reload starts the evening over
  }
}

function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // fine
  }
}

// ==========================================================================
//  The box, the eraser, the flip
// ==========================================================================

async function openBox() {
  const box = $("deluxe-box");
  box.hidden = false;
  document.body.dataset.phase = "box";
  say("Kijk eens wat ik heb: de deluxe-doos! Twee dobbelspellen in één.", "happy");
  await new Promise((resolve) => $("box-open").addEventListener("click", resolve, { once: true }));
  liveEvent("dice-box", {});
  box.classList.add("is-open");
  sfx("pop");
  buzz(20);
  await sleep(650);
  document.body.dataset.phase = "play";
  await sleep(500);
  box.hidden = true;
}

/** She wipes the board with the eraser (or it wipes itself if she just taps it). */
async function wipeBoard() {
  const tableau = $("tableau");
  const eraser = $("eraser");
  const face = $("face-worp");
  const marks = [...face.querySelectorAll(".cell.is-crossed, .worp__pts.is-ringed, .mission.is-done, .bang.is-used, .sheet__total, .worp__grid .cell.is-column-done")];
  const unique = [...new Set(marks)];
  const rects = () => {
    const t = tableau.getBoundingClientRect();
    return unique.map((el) => {
      const r = el.getBoundingClientRect();
      return { el, x: r.left - t.left + r.width / 2, y: r.top - t.top + r.height / 2 };
    });
  };
  let targets = rects();
  let wiped = 0;
  const total = Math.max(1, targets.length);

  eraser.hidden = false;
  tableau.classList.add("is-wiping");
  const start = { x: tableau.clientWidth * 0.82, y: tableau.clientHeight * 0.78 };
  const place = (x, y) => {
    eraser.style.setProperty("--ex", `${x.toFixed(0)}px`);
    eraser.style.setProperty("--ey", `${y.toFixed(0)}px`);
  };
  place(start.x, start.y);
  say("Pak de wisser en veeg het bord schoon! Geen scoreblok nodig.", "happy");
  liveEvent("dice-wipe", { step: "start" });

  return new Promise((resolve) => {
    let done = false;
    let dragging = false;
    let moved = 0;
    let last = null;
    let lastSound = 0;
    let frame = 0;
    let pending = null;

    const reach = () => Math.max(26, eraser.offsetWidth * 0.62);
    const wipeAt = (x, y) => {
      const r = reach();
      for (const t of targets) {
        if (t.done) continue;
        if (Math.abs(t.x - x) < r && Math.abs(t.y - y) < r * 0.7) {
          t.done = true;
          t.el.classList.add("is-wiped");
          wiped += 1;
        }
      }
      if (wiped / total >= 0.8) finish();
    };

    const finish = async () => {
      if (done) return;
      done = true;
      clearTimeout(helpTimer);
      tableau.removeEventListener("pointerdown", down);
      for (const t of targets) t.el.classList.add("is-wiped");
      eraser.classList.remove("is-held");
      sfx("sparkle");
      say("Zo goed als nieuw!", "wow");
      liveEvent("dice-wipe", { step: "done" });
      await sleep(900);
      eraser.classList.add("is-away");
      await sleep(400);
      eraser.hidden = true;
      eraser.classList.remove("is-away", "is-auto");
      tableau.classList.remove("is-wiping");
      resolve();
    };

    const autoWipe = () => {
      if (done) return;
      tableau.removeEventListener("pointerdown", down);
      eraser.classList.add("is-auto");
      sfx("wipe", 2.2);
      const width = tableau.clientWidth;
      for (const t of targets) setTimeout(() => !t.done && (t.done = true, t.el.classList.add("is-wiped")), 250 + (1 - t.x / width) * 1400 + Math.random() * 200);
      setTimeout(finish, 2000);
    };

    const toLocal = (event) => {
      const t = tableau.getBoundingClientRect();
      return { x: event.clientX - t.left, y: event.clientY - t.top };
    };
    const move = (event) => {
      if (!dragging) return;
      const p = toLocal(event);
      if (last) moved += Math.hypot(p.x - last.x, p.y - last.y);
      last = p;
      pending = p;
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (!pending) return;
          place(pending.x, pending.y);
          wipeAt(pending.x, pending.y);
          const now = performance.now();
          if (now - lastSound > 260) {
            lastSound = now;
            sfx("wipe", 0.25);
          }
        });
      }
    };
    const up = (event) => {
      if (!dragging) return;
      dragging = false;
      eraser.classList.remove("is-held");
      tableau.removeEventListener("pointermove", move);
      tableau.removeEventListener("pointerup", up);
      tableau.removeEventListener("pointercancel", up);
      // just a tap on the eraser: it does the wiping itself
      if (moved < 12 && event.type === "pointerup") autoWipe();
    };
    const down = (event) => {
      if (done || event.button > 0) return;
      event.preventDefault();
      targets = targets.map((t) => (t.done ? t : { ...rects().find((r) => r.el === t.el), done: false }));
      dragging = true;
      moved = 0;
      last = toLocal(event);
      eraser.classList.add("is-held");
      place(last.x, last.y);
      wipeAt(last.x, last.y);
      tableau.setPointerCapture?.(event.pointerId);
      tableau.addEventListener("pointermove", move);
      tableau.addEventListener("pointerup", up);
      tableau.addEventListener("pointercancel", up);
      clearTimeout(helpTimer);
      helpTimer = setTimeout(nudge, 9000);
    };
    tableau.addEventListener("pointerdown", down);
    const nudge = () => {
      if (done || dragging) return;
      say("Zal ik even helpen?");
      setTimeout(autoWipe, 900);
    };
    let helpTimer = setTimeout(nudge, 12000);
  });
}

/** Turn the board over: the clean side goes down, Pienter comes up. */
async function flipBoard() {
  const card = $("tableau-card");
  $("face-pienter").innerHTML = pienterMarkup(game.full ? undefined : 1);
  card.classList.add("is-flipping-out");
  $("bak").classList.add("is-swapping"); // the round 1 dice go, round 2's come
  sfx("swish");
  await sleep(330);
  $("face-worp").hidden = true;
  $("face-pienter").hidden = false;
  $("cat-board").hidden = true;
  document.body.dataset.game = "pienter";
  card.classList.remove("is-flipping-out");
  card.classList.add("is-flipping-in");
  await sleep(380);
  card.classList.remove("is-flipping-in");
  liveEvent("dice-wipe", { step: "flipped" });
}

async function partRibbon(index, result) {
  sfx("chime");
  liveEvent("step-done", { n: index + 1, total: STEPS.length, name: STEPS[index].name, stars: result.stars, word: "potje" });
  await showRibbon({
    kicker: `Potje ${index + 1} van ${STEPS.length} klaar!`,
    heading: result.heading,
    stars: result.stars,
    message: result.detail,
    dots: { done: index + 1, total: STEPS.length },
    action: { label: `Verder: ${STEPS[index + 1].name}` },
    auto: 3800,
  });
}

// ==========================================================================
//  Go
// ==========================================================================

async function run() {
  await game.arrived; // she tears the wrapping paper open first (and with that tap the game has sound)
  let saved = load();
  const devStep = Number(params.get("step"));
  if (game.isDev && devStep === 2) saved = { part: 2, worp: { stars: 3, throws: 7, points: 12 } };
  if (game.isDev && devStep === 1) saved = null;

  let worpResult = saved?.part === 2 ? saved.worp : null;

  if (!worpResult) {
    await openBox();
    stat("Potje 1 van 2");
    liveEvent("step", { n: 1, total: STEPS.length, name: STEPS[0].name, word: "potje" });
    const r = await playWorp({ ...ctx, face: $("face-worp"), catBoardEl: $("cat-board") });
    worpResult = r;
    save({ part: 2, worp: r });
    await partRibbon(0, {
      stars: r.stars,
      heading: "Alle missies gehaald!",
      detail: `In ${r.throws} worpen, samen met ${chefName}. Goed voor ${r.points} punten.`,
    });
    await wipeBoard();
    await flipBoard();
  } else {
    document.body.dataset.phase = "play";
    $("face-worp").hidden = true;
    $("face-pienter").hidden = false;
    $("face-pienter").innerHTML = pienterMarkup(game.full ? undefined : 1);
    say("Welkom terug! We gaan verder met Pienter.", "happy");
    await sleep(1800);
  }

  stat("Potje 2 van 2");
  liveEvent("step", { n: 2, total: STEPS.length, name: STEPS[1].name, word: "potje" });
  const p = await playPienter({ ...ctx, face: $("face-pienter") });

  // the whole evening: one star rating (the average of the two rounds)
  clearSave();
  const overall = Math.max(1, Math.min(3, Math.round((worpResult.stars + p.stars) / 2)));
  const before = starsOf(ID);
  saveStars(ID, overall);
  const record = before && overall > before ? " Nieuw record!" : "";
  await sleep(600);
  game.win({
    kicker: "Dobbelavond voorbij!",
    heading: "Wat een spelavond!",
    stars: overall,
    message: `Worp op Worp: alle missies in ${worpResult.throws} worpen. Pienter: ${p.points} punten.${record}`,
    // for her book: the score sheet of the evening
    keepsake: { worp: { throws: worpResult.throws, points: worpResult.points, stars: worpResult.stars }, pienter: { points: p.points, stars: p.stars }, full: game.full },
  });
}

run();
