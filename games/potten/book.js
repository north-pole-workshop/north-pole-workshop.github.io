// The cookbook (before step 1): she opens Mistletoe's Christmas cookbook, flips
// through the recipes (arrows or a swipe) and picks one with "Deze maak ik!".

import { sfx, buzz, sleep, toSvg, chefName } from "../kitchen/kitchen.js";
import { liveEvent } from "../../js/live.js";
import { recipesFor, layersOf, INGREDIENTS } from "./recipes.js";
import { miniJarMarkup, TOPPINGS } from "./art.js";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FLIP_MS = reducedMotion ? 0 : 230; // each half of a page turn

/** Resolves with the chosen recipe. */
export function play({ chef, meter, full }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const book = document.getElementById("book");
    const nav = document.getElementById("book-nav");
    const left = document.getElementById("page-left");
    const right = document.getElementById("page-right");
    const leaf = document.getElementById("leaf");
    const leafPaper = document.getElementById("leaf-paper");
    const leafContent = document.getElementById("leaf-content");
    const recipes = recipesFor(full);
    let page = 0;
    let opened = false;
    let busy = false;
    let chosen = false;

    document.getElementById("cover-jar").innerHTML = miniJarMarkup(layersOf(recipes[0], false), "cover");
    fitCoverLine(document.getElementById("cover-owner"), `van ${chefName}`);
    meter(0);
    chef.say(`Kijk, mijn kookboek! Recepten voor kerstcadeaus in een pot. Tik erop!`, "happy");

    // ---------- opening the book ----------

    async function open() {
      if (opened) return;
      opened = true;
      book.setAttribute("aria-label", "Het kookboek, open");
      book.removeAttribute("role");
      book.removeAttribute("tabindex");
      sfx("flip");
      renderPages(0);
      book.classList.remove("is-closed");
      book.classList.add("is-opening");
      liveEvent("pot-book", {});
      await sleep(reducedMotion ? 0 : 640);
      book.classList.remove("is-opening");
      book.classList.add("is-open");
      nav.removeAttribute("hidden"); // (SVG has no .hidden property)
      updateNav();
      chef.say(recipes.length > 1
        ? `Welke maken we? Blader met de pijltjes, en tik op „Deze maak ik!”.`
        : `Deze maken we! Tik op „Deze maak ik!”.`, "neutral");
    }

    book.addEventListener("click", () => open());
    book.addEventListener("keydown", (event) => {
      if (!opened && (event.key === "Enter" || event.key === " ")) {
        event.preventDefault();
        open();
      }
    });

    // ---------- the two pages of a recipe ----------

    function renderPages(index) {
      left.innerHTML = leftPage(recipes[index], index, full);
      right.innerHTML = rightPage(recipes[index], index, full);
      wireChoose();
    }

    function wireChoose() {
      const button = right.querySelector(".page__choose");
      button?.addEventListener("click", (event) => {
        event.stopPropagation();
        choose();
      });
      button?.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          choose();
        }
      });
    }

    // ---------- turning pages ----------

    async function turn(step) {
      const next = page + step;
      if (!opened || busy || chosen || next < 0 || next >= recipes.length) return;
      busy = true;
      sfx("flip");
      const forward = step > 0;
      // the leaf: first the page that turns, then the back of it on the other side
      leaf.removeAttribute("hidden");
      leafPaper.setAttribute("x", forward ? 300 : 28);
      leafContent.innerHTML = forward ? rightPage(recipes[page], page, full) : leftPage(recipes[page], page, full);
      if (forward) right.innerHTML = rightPage(recipes[next], next, full);
      else left.innerHTML = leftPage(recipes[next], next, full);
      leaf.classList.add(forward ? "is-folding-right" : "is-folding-left");
      await sleep(FLIP_MS);
      leaf.classList.remove("is-folding-right", "is-folding-left");
      leafPaper.setAttribute("x", forward ? 28 : 300);
      leafContent.innerHTML = forward ? leftPage(recipes[next], next, full) : rightPage(recipes[next], next, full);
      leaf.classList.add(forward ? "is-unfolding-left" : "is-unfolding-right");
      await sleep(FLIP_MS);
      leaf.classList.remove("is-unfolding-left", "is-unfolding-right");
      renderPages(next);
      leaf.setAttribute("hidden", "");
      leafContent.innerHTML = "";
      page = next;
      updateNav();
      busy = false;
      liveEvent("pot-page", { title: recipes[page].title });
      chef.say(PAGE_LINES[recipes[page].id] ?? `${recipes[page].title}! Mmm.`, "happy");
    }

    function updateNav() {
      document.getElementById("page-count").textContent = `${page + 1} / ${recipes.length}`;
      document.getElementById("page-prev").classList.toggle("is-off", page === 0);
      document.getElementById("page-next").classList.toggle("is-off", page === recipes.length - 1);
      nav.classList.toggle("is-single", recipes.length < 2);
    }

    for (const [id, step] of [["page-prev", -1], ["page-next", 1]]) {
      const button = document.getElementById(id);
      button.addEventListener("click", () => turn(step));
      button.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          turn(step);
        }
      });
    }
    stage.addEventListener("keydown", (event) => {
      if (event.key === "ArrowRight") turn(1);
      if (event.key === "ArrowLeft") turn(-1);
    });

    // a swipe across the pages turns them too
    let swipe = null;
    book.addEventListener("pointerdown", (event) => {
      if (opened) swipe = { x: event.clientX, y: event.clientY, svg: toSvg(stage, event) };
    });
    addEventListener("pointerup", (event) => {
      if (!swipe) return;
      const dx = event.clientX - swipe.x;
      const dy = event.clientY - swipe.y;
      swipe = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) turn(dx < 0 ? 1 : -1);
    });

    // ---------- picking a recipe ----------

    async function choose() {
      if (chosen || busy || !opened) return;
      chosen = true;
      const recipe = recipes[page];
      const button = right.querySelector(".page__choose");
      button?.classList.add("is-chosen");
      sfx("stamp");
      buzz(25);
      meter(1);
      liveEvent("pot-recipe", { title: recipe.title });
      chef.say(`${recipe.title}! Goede keus. Op naar de voorraadkast!`, "wow");
      await sleep(1500);
      resolve(recipe);
    }
  });
}

const PAGE_LINES = {
  chocolademelk: "Warme chocolademelk, met marshmallows. Mmm!",
  granola: "Kerstgranola: knapperig, met noten en cranberries!",
  koekjes: "Een koekjesmix! Net als in de Kerstbakkerij.",
};

// ---------- what's on the pages ----------

function esc(text) {
  return String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
}

/** Split a line of text into lines of at most `max` characters. */
export function wrap(text, max) {
  const lines = [];
  let line = "";
  for (const word of String(text).split(/\s+/)) {
    if (line && (line + " " + word).length > max) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function titleLines(title) {
  if (title.length <= 14) return [title];
  const dash = title.indexOf("-");
  if (dash > 0) return [title.slice(0, dash + 1), title.slice(dash + 1)];
  const space = title.indexOf(" ");
  return space > 0 ? [title.slice(0, space), title.slice(space + 1)] : [title];
}

function leftPage(recipe, index, full) {
  const lines = titleLines(recipe.title);
  const title = lines.map((line, i) => `<text class="page__title" x="164" y="${lines.length > 1 ? 140 + i * 30 : 152}">${esc(line)}</text>`).join("");
  const note = wrap(`${recipe.note}`, 24).slice(0, 2);
  return `
    ${title}
    <g transform="translate(164 456) scale(0.84)">${miniJarMarkup(layersOf(recipe, full), `page-${index}-${Math.random().toString(36).slice(2, 7)}`)}
      <g transform="translate(76 -150) rotate(18) scale(0.7)">${TOPPINGS[recipe.topping]?.markup ?? ""}</g>
    </g>
    <g class="page__note">
      ${note.map((line, i) => `<text x="164" y="${(note.length > 1 ? 494 : 506) + i * 25}">${esc(line)}</text>`).join("")}
      <text class="page__sign" x="270" y="${500 + note.length * 25 + 4}">${esc(chefName)}</text>
    </g>`;
}

function rightPage(recipe, index, full) {
  const layers = layersOf(recipe, full);
  const rows = layers.map(({ id, grams }, i) => {
    const y = 176 + i * 31;
    return `<text class="page__item" x="324" y="${y}">${esc(titleOf(id))}</text>
      <line x1="${330 + titleOf(id).length * 9.6}" y1="${y - 4}" x2="${508 - String(grams).length * 9}" y2="${y - 4}" class="page__dots"/>
      <text class="page__item page__item--grams" x="550" y="${y}">${grams} g</text>`;
  }).join("");
  const howto = wrap(recipe.howto, 23).slice(0, 4);
  const howY = 176 + layers.length * 31 + 26;
  return `
    <text class="page__heading" x="436" y="140">Wat heb je nodig?</text>
    ${rows}
    <text class="page__heading page__heading--small" x="324" y="${howY}" text-anchor="start">Zo maak je het:</text>
    ${howto.map((line, i) => `<text class="page__howto" x="324" y="${howY + 28 + i * 24}">${esc(line)}</text>`).join("")}
    <g class="page__choose" role="button" tabindex="0" aria-label="Deze maak ik: ${esc(recipe.title)}">
      <rect x="334" y="496" width="204" height="46" rx="23" fill="#7e1a2b" transform="translate(0 4)"/>
      <rect class="page__choose-face" x="334" y="496" width="204" height="46" rx="23" fill="#b8283f"/>
      <text class="page__choose-label" x="436" y="526">Deze maak ik!</text>
    </g>
`;
}

/** "Chocoladedruppels" for the list (the jar's label without its line break). */
export function titleOf(id) {
  return INGREDIENTS[id].label.replace(/-\n/g, "").replace(/\n/g, " ");
}

// The cat's name on the cover (a long name is squeezed to fit the gold frame,
// measured again once the font is there)
function fitCoverLine(line, words) {
  if (!line) return;
  line.textContent = words;
  const fit = () => {
    line.removeAttribute("textLength");
    try {
      if (line.getComputedTextLength() > 206) {
        line.setAttribute("textLength", "206");
        line.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    } catch {
      // not drawn yet: fine as it is
    }
  };
  fit();
  document.fonts?.ready.then(fit);
}
