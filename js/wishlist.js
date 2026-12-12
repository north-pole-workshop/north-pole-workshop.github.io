// ==========================================================================
//  Her wish list ("Verlanglijstje"): a handwritten paper taped to the wall,
//  between the photo frame and the fireplace. Every game she plays writes
//  its line onto it, with a question mark: does she really get it?
//  "? ? ?" stands for the games still to come. After the big reveal the
//  real ones get "Echt!" and her guesses are marked.
//
//  Tap the paper (or the list button in the top bar) and the camera zooms in
//  to read it. Tap a line to hear its hint again.
// ==========================================================================

import { config } from "./config.js";
import { isUnwrapped, presentState, starsOf, revealedYear, savedGuess } from "./progress.js";
import { liveEvent } from "./live.js";
import { sfx } from "./audio.js";
import { camera } from "./camera.js";

const NS = "http://www.w3.org/2000/svg";
const LEFT = 1022;      // where the numbers go
const TEXT_X = 1037;    // where the words start
const RIGHT = 1134;     // the question marks line up here
const FIRST_LINE = 309;
const LINE_GAP = 26;
const MAX_TEXT = 84;    // longer wishes are squeezed to fit
const MAX_REAL = 64;    // ...a bit more on the real ones, to leave room for "Echt!"

export function setupWishlist({ companion, onBigQuestion = () => {}, onRevealAgain = () => {} } = {}) {
  const paper = document.getElementById("wish-paper");
  const lines = document.getElementById("wishlist-lines");
  const gap = Math.min(LINE_GAP, 150 / Math.max(1, config.presents.length));
  let toldOnce = false;
  let unwritten = null; // a line still waiting for its hint card to fly in (js/hints.js)

  // ---------- Drawing the lines ----------

  function render({ skip } = {}) {
    if (skip !== undefined) unwritten = skip;
    const revealed = Boolean(revealedYear());
    const guess = new Set(savedGuess() ?? []);
    lines.replaceChildren(...config.presents.map((p, i) => {
      const y = FIRST_LINE + i * gap;
      const played = isUnwrapped(p.id) && p.id !== unwritten;
      const g = svg("g", { class: "r-wish", "data-id": p.id });
      // a generous tap area for the whole line
      g.append(svg("rect", { x: 1016, y: y - 18, width: 122, height: gap, fill: "transparent", "pointer-events": "all" }));
      g.append(svg("text", { class: "r-wish__num", x: LEFT, y }, `${i + 1}.`));
      const ink = svg("g", { class: "r-wish__ink" });
      if (played) {
        const real = revealed && p.real;
        ink.append(fitText(svg("text", { class: "r-wish__text", x: TEXT_X, y }, p.wish || p.title), real ? MAX_REAL : MAX_TEXT));
        if (real) {
          g.classList.add("is-real");
          ink.append(svg("text", { class: "r-wish__real", x: RIGHT + 2, y: y - 1, "text-anchor": "end", transform: `rotate(-10 ${RIGHT} ${y})` }, "Echt!"));
        } else if (!revealed) {
          ink.append(svg("text", { class: "r-wish__mark", x: RIGHT, y, "text-anchor": "end" }, "?"));
        }
        if (revealed && guess.has(p.id)) {
          ink.append(svg("text", { class: "r-wish__guess", x: TEXT_X + 1, y: y + 9 }, "jouw gok"));
        }
      } else {
        ink.append(svg("text", { class: "r-wish__text is-unknown", x: TEXT_X, y }, "? ? ?"));
      }
      g.append(ink);
      return g;
    }));
    requestAnimationFrame(circleTheRealOnes);
  }

  // the real ones, circled in red marker (the way Santa ticks a list)
  function circleTheRealOnes() {
    for (const g of lines.querySelectorAll(".r-wish.is-real")) {
      const text = g.querySelector(".r-wish__text");
      if (!text || g.querySelector("ellipse")) continue;
      const y = Number(text.getAttribute("y"));
      const w = Math.min(MAX_REAL, textWidth(text));
      text.after(svg("ellipse", {
        cx: TEXT_X + w / 2, cy: y - 5, rx: w / 2 + 6, ry: 11, fill: "none",
        stroke: "#c23048", "stroke-width": 2, transform: `rotate(-3 ${TEXT_X + w / 2} ${y - 5})`,
      }));
    }
  }

  // ---------- A new line, written in after a game ----------

  /** Screen rectangle of a present's line (where the flying hint card lands). */
  function lineRect(id) {
    const line = lines.querySelector(`.r-wish[data-id="${id}"] .r-wish__ink`) ?? lines;
    return line.getBoundingClientRect();
  }

  function write(id) {
    unwritten = null;
    render();
    const line = lines.querySelector(`.r-wish[data-id="${id}"]`);
    if (line) {
      line.classList.add("is-writing");
      setTimeout(() => line.classList.remove("is-writing"), 1300);
    }
    paper.classList.remove("is-bumped");
    void paper.getBoundingClientRect();
    paper.classList.add("is-bumped");
    sfx("scribble");
  }

  // ---------- Reading it close up ----------

  async function open() {
    if (camera.focusedOn(paper)) return;
    render();
    liveEvent("list", {});
    await camera.focus(paper, { maxScale: 4.5, pad: 0.06 });
    if (!camera.focusedOn(paper)) return;
    const played = config.presents.filter((p) => isUnwrapped(p.id)).length;
    const total = config.presents.length;
    const chips = [];
    if (revealedYear()) {
      chips.push({ label: "Bekijk de onthulling nog eens", onClick: () => camera.release().then(onRevealAgain) });
    } else if (played === total) {
      chips.push({ label: "Naar de grote vraag", onClick: () => camera.release().then(onBigQuestion) });
    }
    camera.setChips(chips);
    if (!toldOnce) {
      toldOnce = true;
      const lines = revealedYear()
        ? ["Rood omcirkeld: dat krijg je écht!"]
        : !played
          ? ["Je verlanglijstje! Elk spelletje schrijft er iets op."]
          : [`${played} van de ${total} staan erop. Tik op een regel voor de hint.`, "Maar wat krijg je écht? Dat blijft nog even geheim..."];
      companion.say(lines, { interrupt: true });
    }
  }

  // tap the paper: zoom in; tap a line while close: hear its hint
  paper.addEventListener("click", (event) => {
    if (!camera.focusedOn(paper)) {
      open();
      return;
    }
    const id = event.target.closest(".r-wish")?.dataset.id;
    const present = config.presents.find((p) => p.id === id);
    if (!present) return;
    if (!isUnwrapped(present.id)) {
      companion.say(presentState(present.id) === "wrapping" ? "Dat cadeau wordt nog ingepakt." : "Dat spelletje heb je nog niet gespeeld!", { interrupt: true });
      return;
    }
    const stars = starsOf(present.id);
    companion.say([
      `${present.title}${stars ? ` (${"★".repeat(stars)}${"☆".repeat(3 - stars)})` : ""}:`,
      present.hint?.message?.replace(/\n/g, " ") || "Hmm... wat zou het zijn?",
    ], { interrupt: true });
  });

  paper.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      open();
    }
  });

  render();
  document.fonts?.ready.then(() => render());
  return { render, write, lineRect, open, paper };
}

// ---------- SVG helpers ----------

function svg(tag, attrs = {}, text = null) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text !== null) el.textContent = text;
  return el;
}

function textWidth(el) {
  try {
    return el.getComputedTextLength() || MAX_TEXT;
  } catch {
    return MAX_TEXT;
  }
}

// Squeeze a long wish to fit the line (once the font is there to measure)
function fitText(text, max) {
  requestAnimationFrame(() => {
    try {
      if (text.getComputedTextLength() > max) {
        text.setAttribute("textLength", String(max));
        text.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    } catch {
      // not rendered yet
    }
  });
  return text;
}
