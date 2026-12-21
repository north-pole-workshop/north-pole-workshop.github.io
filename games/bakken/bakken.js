// ==========================================================================
//  Kerstbakkerij: one game in four steps, together a batch of gingerbread.
//
//    1. mix.js       deeg maken (ingredients into the bowl, stir)
//    2. roll.js      rollen en steken (rolling pin, cookie cutters)
//    3. bake.js      bakken (tap each cookie out when it's golden; the full
//                    version then has the spatula and the cooling rack)
//    4. decorate.js  versieren (icing, candy, sprinkles, the platter)
//
//  Each step's drawing is a <template> in index.html. Between steps a ribbon
//  shows her stars and carries on by itself; after the last one she wins
//  the present. If she leaves
//  halfway (or the page reloads), she carries on at the step she was at.
//
//  The first time it's a little shorter (no cooling rack); "Nog een keer
//  spelen" plays the full version (see game.full in js/game-kit.js).
//  Dev mode: ?dev&step=3 starts at step 3 (handy while tuning a step).
// ==========================================================================

import { setupKitchen, pinPhoto, sleep, sfx, savedCookieShapes } from "../kitchen/kitchen.js";
import { starsOf, saveStars } from "../../js/progress.js";
import { showRibbon } from "../../js/game-kit.js";
import { liveEvent } from "../../js/live.js";
import * as mix from "./mix.js";
import * as roll from "./roll.js";
import * as bake from "./bake.js";
import * as decorate from "./decorate.js";

const GAME_ID = "bakken"; // the present's id in js/config.js
const STEPS = [
  { id: "mix", ...mix },
  { id: "roll", ...roll },
  { id: "bake", ...bake },
  { id: "decorate", ...decorate },
];
const SAVE_KEY = "secret-santa-bakken";
const RESUME_HOURS = 12;

// the photo of the last step (photos/decorate.jpg) also shows when she wins
const { game, chef, meter } = setupKitchen(GAME_ID, { photo: "decorate" });
const stepText = document.querySelector("[data-step]");

run();

async function run() {
  await game.arrived; // she tears the wrapping paper open first (and with that tap the game has sound)
  const start = startingPoint();
  const stars = start.stars;
  let last = null;

  if (start.resumed) {
    showStep(STEPS[start.at], start.at, { quiet: true });
    chef.say(`Welkom terug! We gaan verder met stap ${start.at + 1}: ${STEPS[start.at].name.toLowerCase()}.`, "happy");
    await sleep(1800);
  }

  for (let at = start.at; at < STEPS.length; at += 1) {
    const step = STEPS[at];
    showStep(step, at);
    liveEvent("step", { n: at + 1, total: STEPS.length, name: step.name });
    last = await step.play({ chef, meter, full: game.full });
    stars[at] = last.stars;
    save(at + 1, stars);
    sfx("sparkle");
    await sleep(1100);
    if (at < STEPS.length - 1) await stepCard(at, last);
  }

  // All four steps done: one star rating for the whole game (the average)
  clearSave();
  const overall = Math.max(1, Math.min(3, Math.round(stars.reduce((a, b) => a + b, 0) / stars.length)));
  const before = starsOf(GAME_ID);
  saveStars(GAME_ID, overall);
  const record = before && overall > before ? " Nieuw record!" : "";
  game.win({
    kicker: `Alle ${STEPS.length} stappen klaar!`,
    heading: last.heading,
    stars: overall,
    message: `${last.detail}${record}`,
    // for her book: the cookie she iced herself, and the shapes she cut out
    keepsake: { cookie: last.cookie ?? null, shapes: savedCookieShapes(), steps: stars },
  });
}

/** Swap the step's drawing into the stage. */
function showStep(step, index, { quiet = false } = {}) {
  const current = document.getElementById("stage");
  if (current.dataset.scene === step.id) return;
  const drawing = document.getElementById(`step-${step.id}`).content.querySelector("svg");
  const stage = document.importNode(drawing, true);
  stage.dataset.scene = step.id;
  if (!quiet) stage.classList.add("is-entering");
  current.replaceWith(stage);
  document.body.dataset.scene = step.id;
  stepText.textContent = `Stap ${index + 1} van ${STEPS.length}`;
  meter(0);
  pinPhoto(stage, step.id);
}

/** Between steps: her stars on a ribbon, and on to the next step by itself. */
async function stepCard(index, result) {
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

// ---------- Where to start: the beginning, where she left off, or ?step= in dev mode ----------

function startingPoint() {
  if (game.isDev) {
    const wanted = new URLSearchParams(location.search).get("step");
    if (wanted) {
      const index = /^\d+$/.test(wanted) ? Number(wanted) - 1 : STEPS.findIndex((s) => s.id === wanted);
      if (index >= 0 && index < STEPS.length) return { at: index, stars: Array(index).fill(3), resumed: false };
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    const fresh = saved && Date.now() - saved.time < RESUME_HOURS * 3600 * 1000;
    if (fresh && saved.at > 0 && saved.at < STEPS.length && Array.isArray(saved.stars)) {
      return { at: saved.at, stars: saved.stars.slice(0, saved.at), resumed: true };
    }
  } catch {
    // start at the beginning
  }
  return { at: 0, stars: [], resumed: false };
}

function save(at, stars) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ at, stars, time: Date.now() }));
  } catch {
    // fine: a reload just starts over
  }
}

function clearSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // fine
  }
}
