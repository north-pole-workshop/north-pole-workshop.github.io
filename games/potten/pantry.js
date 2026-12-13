// Step 1, De voorraadkast: a cupboard full of glass storage jars with
// handwritten labels. She taps the ones on the recipe's shopping list; some
// look alike (sugar and salt, cacao and coffee), so she reads the labels.

import { sfx, buzz, sleep, NS } from "../kitchen/kitchen.js";
import { liveEvent } from "../../js/live.js";
import { INGREDIENTS, shelfOf, starsForPantry } from "./recipes.js";
import { jarMarkup } from "./art.js";
import { titleOf } from "./book.js";

export const name = "De voorraadkast";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const COLUMNS = [118, 300, 482];

/** Resolves with { heading, stars, detail } once every jar on the list is out. */
export function play({ chef, meter, full, recipe }) {
  return new Promise((resolve) => {
    const { needed, decoys } = shelfOf(recipe, full);
    const ids = shuffle([...needed, ...decoys]);
    const rows = ids.length > 6 ? 3 : 2;
    // where the shelves are (the jars stand on them), and how big the jars are
    const shelfY = rows === 3 ? [292, 456, 620] : [362, 612];
    const scale = rows === 3 ? 0.96 : 1.2;
    const picked = new Set();
    let mistakes = 0;
    let wrongSaid = 0;
    let done = false;

    // ---------- the cupboard and its jars ----------

    document.getElementById("shelves").innerHTML = shelfY.map((y) => `
      <rect x="32" y="${y}" width="536" height="16" fill="#a36d3f"/>
      <rect x="32" y="${y}" width="536" height="4" fill="#c48a55"/>
      <rect x="32" y="${y + 16}" width="536" height="8" fill="#000" opacity="0.22"/>`).join("");

    const jarLayer = document.getElementById("jars");
    ids.forEach((id, i) => {
      const x = COLUMNS[i % 3];
      const y = shelfY[Math.floor(i / 3)];
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "pantry-jar");
      g.setAttribute("transform", `translate(${x} ${y})`);
      g.setAttribute("role", "button");
      g.setAttribute("tabindex", "0");
      g.setAttribute("aria-label", `Een pot ${titleOf(id).toLowerCase()}`);
      g.dataset.id = id;
      g.innerHTML = `<g class="pantry-jar__lift"><g transform="scale(${scale})">
        <rect x="-62" y="-150" width="124" height="156" fill="transparent"/>
        ${jarMarkup(id, { index: i, uid: `pantry-${i}` })}</g></g>`;
      jarLayer.append(g);
      g.addEventListener("click", () => pick(g));
      g.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          pick(g);
        }
      });
    });

    // ---------- the shopping list ----------

    document.getElementById("note-title").textContent = `${recipe.title}: dit heb je nodig`;
    const items = document.getElementById("note-items");
    const size = needed.length > 3 ? 21 : 27;
    let x = 0;
    const parts = needed.map((id) => {
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "note__item");
      g.dataset.id = id;
      g.innerHTML = `<rect class="note__box" x="0" y="${-size * 0.72}" width="${size * 0.8}" height="${size * 0.8}" rx="3"/>
        <path class="note__tick" d="M ${size * 0.12} ${-size * 0.34} L ${size * 0.34} ${-size * 0.1} L ${size * 0.74} ${-size * 0.72}"/>
        <text class="note__text" x="${size * 1.05}" y="0" font-size="${size}">${titleOf(id)}</text>
        <line class="note__strike" x1="${size * 1}" y1="${-size * 0.3}" x2="${size * 1.05}" y2="${-size * 0.3}"/>`;
      items.append(g);
      const width = size * 1.05 + g.querySelector("text").getComputedTextLength();
      g.querySelector(".note__strike").setAttribute("x2", (width + 2).toFixed(1));
      const part = { g, x, width };
      x += width + size * 1.1;
      return part;
    });
    const total = x - size * 1.1;
    const fit = Math.min(1, 504 / total);
    for (const part of parts) part.g.setAttribute("transform", `translate(${(-total / 2 * fit + part.x * fit).toFixed(1)} 24) scale(${fit.toFixed(3)})`);

    meter(0);
    chef.say(`Pak de potten die op het lijstje staan. Lees de etiketten goed!`, "neutral");

    // ---------- picking ----------

    async function pick(g) {
      if (done) return;
      const id = g.dataset.id;
      if (picked.has(id)) return;
      if (needed.includes(id)) {
        picked.add(id);
        g.classList.add("is-picked");
        g.removeAttribute("tabindex");
        g.setAttribute("aria-label", `${titleOf(id)}: gepakt`);
        items.querySelector(`[data-id="${id}"]`)?.classList.add("is-ticked");
        sfx("clink");
        buzz(15);
        meter(picked.size / needed.length);
        liveEvent("pot-jar", { name: titleOf(id), ok: true, n: picked.size, total: needed.length });
        if (picked.size < needed.length) {
          chef.say(say(GOT[(picked.size - 1) % GOT.length], id), "happy");
          return;
        }
        done = true;
        chef.say(mistakes ? "Alles gevonden! Op naar de weegschaal." : "Alles in één keer goed! Op naar de weegschaal.", "wow");
        await sleep(reducedMotion ? 300 : 1300);
        const stars = starsForPantry(mistakes);
        resolve({
          heading: mistakes ? "Alles gevonden!" : "Foutloos gevonden!",
          stars,
          detail: mistakes === 0
            ? `${needed.length} potten, geen enkele vergissing.`
            : `${needed.length} potten, ${mistakes === 1 ? "één keer" : `${mistakes} keer`} de verkeerde.`,
        });
        return;
      }
      // not on the list
      mistakes += 1;
      g.classList.remove("is-wrong");
      void g.getBoundingClientRect();
      g.classList.add("is-wrong");
      sfx("nope");
      buzz([20, 40, 20]);
      liveEvent("pot-jar", { name: titleOf(id), ok: false });
      const line = INGREDIENTS[id].wrong ?? say(NOT_IT[wrongSaid % NOT_IT.length], id);
      wrongSaid += 1;
      chef.say(line, "oops");
    }
  });
}

// {X}: the name at the start of a sentence ("Cacao"), {x}: in the middle ("cacao")
const GOT = ["{X}! Die hebben we nodig.", "Ja, de {x}!", "{X}, prima!", "Goed zo, de {x}!", "En de {x}!"];
const NOT_IT = ["{X}? Die staat niet op het lijstje.", "Hmm, {x} hebben we niet nodig.", "Nee, geen {x} vandaag!"];

function say(line, id) {
  return line.replace("{X}", titleOf(id)).replace("{x}", INGREDIENTS[id].name);
}

function shuffle(list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

