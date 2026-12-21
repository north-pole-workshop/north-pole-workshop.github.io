// ==========================================================================
//  Kerst in een pot: a present in a jar, made from Mistletoe's cookbook.
//
//    the cookbook  book.js    she opens it and picks a recipe
//    1. pantry.js  De voorraadkast: the right storage jars off the shelf
//    2. weigh.js   Afwegen: every layer on the precision scale (TARRA!)
//    3. pack.js    Inpakken: lid, cloth, bow, the topping and a tag
//
//  The recipes and ingredients are in recipes.js (no drawing, easy to change);
//  the drawing is in art.js and the <template>s in index.html.
//
//  The first time it's shorter (two recipes, three layers); "Nog een keer
//  spelen" plays the full version (a third recipe, more jars, more layers
//  and a tiny pinch of cinnamon). If she leaves halfway (or the page
//  reloads), she carries on at the step she was at, with the same recipe.
//  Dev mode: ?dev&step=2 starts at step 2 (with the first recipe).
// ==========================================================================

import { setupKitchen, pinPhoto, sleep, sfx } from "../kitchen/kitchen.js";
import { starsOf, saveStars } from "../../js/progress.js";
import { showRibbon } from "../../js/game-kit.js";
import { liveEvent } from "../../js/live.js";
import { injectPotDefs } from "./art.js";
import { RECIPES, recipesFor, layersOf } from "./recipes.js";
import * as book from "./book.js";
import * as pantry from "./pantry.js";
import * as weigh from "./weigh.js";
import * as pack from "./pack.js";

const GAME_ID = "potten"; // the present's id in js/config.js
const STEPS = [
  { id: "pantry", ...pantry },
  { id: "weigh", ...weigh },
  { id: "pack", ...pack },
];
const SAVE_KEY = "secret-santa-potten";
const RESUME_HOURS = 12;

// photos/kookboek.jpg (if there is one) is tucked into the cookbook and shows when she wins
const { game, chef, meter } = setupKitchen(GAME_ID, { photo: "kookboek" });
injectPotDefs();
const stepText = document.querySelector("[data-step]");

run();

async function run() {
  await game.arrived; // she tears the wrapping paper open first (and with that tap the game has sound)
  const start = startingPoint();
  let recipe = start.recipe;
  const stars = start.stars;
  let weighed = start.weighed;

  if (!recipe) {
    showScene("book");
    stepText.textContent = "";
    pinPhoto(document.getElementById("stage"), "kookboek", { x: 522, y: 56, r: 7, w: 84, h: 102 });
    recipe = await book.play({ chef, meter, full: game.full });
    save({ recipe: recipe.id, at: 0, stars: [] });
  } else if (start.resumed) {
    showScene(STEPS[start.at].id, start.at, { quiet: true });
    chef.say(`Welkom terug! We gingen ${recipe.title.toLowerCase()} maken. Verder met stap ${start.at + 1}.`, "happy");
    await sleep(1800);
  }

  let last = null;
  for (let at = start.at; at < STEPS.length; at += 1) {
    const step = STEPS[at];
    showScene(step.id, at);
    liveEvent("step", { n: at + 1, total: STEPS.length, name: step.name });
    last = await step.play({ chef, meter, full: game.full, recipe, weighed });
    if (last.weighed) weighed = last.weighed.map(({ id, grams, target }) => ({ id, grams, target }));
    if (last.stars) stars.push(last.stars);
    save({ recipe: recipe.id, at: at + 1, stars, weighed });
    if (at < STEPS.length - 1) {
      sfx("sparkle");
      await sleep(900);
      await stepCard(at, last);
    }
  }

  // Done: one star rating for the whole game (the pantry and the weighing)
  clearSave();
  const overall = Math.max(1, Math.min(3, Math.round(stars.reduce((a, b) => a + b, 0) / Math.max(1, stars.length))));
  const before = starsOf(GAME_ID);
  saveStars(GAME_ID, overall);
  const record = before && overall > before ? " Nieuw record!" : "";
  const layers = weighed ?? layersOf(recipe, game.full);
  game.win({
    kicker: `Alle ${STEPS.length} stappen klaar!`,
    heading: last.heading,
    stars: overall,
    message: `${recipe.title}: ${layers.length} lagen, op de gram afgewogen en ingepakt.${record}`,
    // for her book: her jar, layer by layer, as she weighed it
    keepsake: {
      recipe: recipe.id,
      layers: layers.map(({ id, grams, target }) => ({ id, grams: Math.round(grams * 10) / 10, target: target ?? grams })),
    },
  });
}

/** Swap a scene's drawing into the stage. */
function showScene(id, index = -1, { quiet = false } = {}) {
  const current = document.getElementById("stage");
  const drawing = document.getElementById(`scene-${id}`).content.querySelector("svg");
  const stage = document.importNode(drawing, true);
  stage.dataset.scene = id;
  if (!quiet) stage.classList.add("is-entering");
  current.replaceWith(stage);
  document.body.dataset.scene = id;
  if (index >= 0) stepText.textContent = `Stap ${index + 1}/${STEPS.length}`;
  meter(0);
}

/** Between steps: her stars on a ribbon, and on to the next step by itself. */
async function stepCard(index, result) {
  const next = STEPS[index + 1];
  sfx("chime");
  liveEvent("step-done", { n: index + 1, total: STEPS.length, name: STEPS[index].name, stars: result.stars ?? 0 });
  await showRibbon({
    kicker: `Stap ${index + 1} van ${STEPS.length} klaar!`,
    heading: result.heading,
    stars: result.stars ?? 0,
    message: result.detail,
    dots: { done: index + 1, total: STEPS.length },
    action: { label: `Verder: ${next.name.toLowerCase()}` },
    auto: 3800,
  });
}

// ---------- Where to start: the cookbook, where she left off, or ?step= in dev mode ----------

function startingPoint() {
  if (game.isDev) {
    const params = new URLSearchParams(location.search);
    const wanted = params.get("step");
    if (wanted) {
      const index = /^\d+$/.test(wanted) ? Number(wanted) - 1 : STEPS.findIndex((s) => s.id === wanted);
      const recipe = RECIPES.find((r) => r.id === params.get("recipe")) ?? recipesFor(game.full)[0];
      if (index >= 0 && index < STEPS.length) return { at: index, recipe, stars: Array(Math.min(index, 2)).fill(3), resumed: false, weighed: null };
    }
  }
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    const fresh = saved && Date.now() - saved.time < RESUME_HOURS * 3600 * 1000;
    const recipe = RECIPES.find((r) => r.id === saved?.recipe);
    if (fresh && recipe && (game.full || !recipe.full) && saved.at >= 0 && saved.at < STEPS.length && Array.isArray(saved.stars)) {
      return { at: saved.at, recipe, stars: saved.stars.slice(0, saved.at), resumed: true, weighed: Array.isArray(saved.weighed) ? saved.weighed : null };
    }
  } catch {
    // start with the cookbook
  }
  return { at: 0, recipe: null, stars: [], resumed: false, weighed: null };
}

function save(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...data, time: Date.now() }));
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
