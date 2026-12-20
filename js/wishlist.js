// ==========================================================================
//  Her wish list ("Verlanglijstje"): a handwritten paper taped to the wall,
//  between the photo frame and the fireplace. Every game she plays writes
//  its line onto it, with a question mark: does she really get it?
//  "? ? ?" stands for the games still to come. Her first real present gets
//  "Echt!" as soon as she has unwrapped it; after the big reveal the other
//  real ones get it too, and her guesses are marked.
//
//  Tap the paper (or the list button in the top bar) and the camera zooms in
//  to read it. Tap a line to hear its hint again.
// ==========================================================================

import { config } from "./config.js";
import { isUnwrapped, presentState, starsOf, revealedYear, savedGuess, knownReal, firstGift } from "./progress.js";
import { liveEvent } from "./live.js";
import { sfx } from "./audio.js";
import { camera } from "./camera.js";
import { giftNameOf } from "./wishes.js";

const NS = "http://www.w3.org/2000/svg";
const LEFT = 1022;      // where the numbers go
const TEXT_X = 1037;    // where the words start
const RIGHT = 1134;     // the question marks line up here
const FIRST_LINE = 309;
const LINE_GAP = 26;
const MAX_TEXT = 84;    // longer wishes are squeezed to fit
const MAX_REAL = 64;    // ...a bit more on the real ones, to leave room for "Echt!"
const WRAP_AT = 20;     // a wish longer than this many letters goes on two or three lines
const SUB_LINE = 16;    // ...this far apart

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
    let y = FIRST_LINE;
    lines.replaceChildren(...config.presents.map((p, i) => {
      const played = isUnwrapped(p.id) && p.id !== unwritten;
      // a real one she knows about says what she really gets (js/config.js: giftName)
      const parts = played ? wrapWish(knownReal(p.id) ? giftNameOf(p) : p.wish || p.title) : ["? ? ?"];
      const extra = (parts.length - 1) * SUB_LINE;
      const g = svg("g", { class: "r-wish", "data-id": p.id });
      // a generous tap area for the whole line
      g.append(svg("rect", { x: 1016, y: y - 18, width: 122, height: gap + extra, fill: "transparent", "pointer-events": "all" }));
      g.append(svg("text", { class: "r-wish__num", x: LEFT, y }, `${i + 1}.`));
      const ink = svg("g", { class: "r-wish__ink" });
      const last = y + extra;
      if (played) {
        const real = knownReal(p.id);
        parts.forEach((part, j) => {
          const text = svg("text", { class: `r-wish__text${parts.length > 1 ? " is-wrapped" : ""}`, x: TEXT_X, y: y + j * SUB_LINE }, part);
          ink.append(fitText(text, real ? MAX_REAL : MAX_TEXT));
        });
        if (real) {
          g.classList.add("is-real");
          ink.append(svg("text", { class: "r-wish__real", x: RIGHT + 2, y: y - 1, "text-anchor": "end", transform: `rotate(-10 ${RIGHT} ${y})` }, "Echt!"));
        } else if (!revealed) {
          ink.append(svg("text", { class: "r-wish__mark", x: RIGHT, y: last, "text-anchor": "end" }, "?"));
        }
        if (revealed && (guess.has(p.id) || p.items?.some((item) => guess.has(item.key)))) {
          ink.append(svg("text", { class: "r-wish__guess", x: TEXT_X + 1, y: last + 9 }, "jouw gok"));
        }
      } else {
        ink.append(svg("text", { class: "r-wish__text is-unknown", x: TEXT_X, y }, "? ? ?"));
      }
      g.append(ink);
      y += gap + extra;
      return g;
    }));
    requestAnimationFrame(circleTheRealOnes);
  }

  // the real ones, circled in red marker (the way Santa ticks a list)
  function circleTheRealOnes() {
    for (const g of lines.querySelectorAll(".r-wish.is-real")) {
      const texts = [...g.querySelectorAll(".r-wish__text")];
      if (!texts.length || g.querySelector("ellipse")) continue;
      // round the whole wish, however many lines it takes
      const y = Number(texts[0].getAttribute("y"));
      const below = (texts.length - 1) * SUB_LINE;
      const w = Math.min(MAX_REAL, Math.max(...texts.map((text) => textWidth(text))));
      const cy = y - 5 + below / 2;
      texts.at(-1).after(svg("ellipse", {
        cx: TEXT_X + w / 2, cy, rx: w / 2 + 6, ry: 11 + below / 2, fill: "none",
        stroke: "#c23048", "stroke-width": 2, transform: `rotate(-3 ${TEXT_X + w / 2} ${cy})`,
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
          : firstGift()?.opened
            ? [`${played} van de ${total} staan erop. Rood omcirkeld: je eerste cadeau!`, "En wat krijg je nog meer? Dat blijft nog even geheim..."]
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
      knownReal(present.id)
        ? firstGift()?.present?.id === present.id ? "Echt! Dat was je eerste cadeau." : "Echt! Die krijg je."
        : present.hint?.message?.replace(/\n/g, " ") || "Hmm... wat zou het zijn?",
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

// A long wish on two or three lines, split between words
function wrapWish(text) {
  if (text.length <= WRAP_AT) return [text];
  const parts = [];
  for (const word of text.split(/\s+/)) {
    const lineSoFar = parts.at(-1);
    if (lineSoFar !== undefined && (lineSoFar + " " + word).length <= WRAP_AT) parts[parts.length - 1] = `${lineSoFar} ${word}`;
    else parts.push(word);
  }
  // never more than three lines: the rest goes on the third
  return parts.length > 3 ? [parts[0], parts[1], parts.slice(2).join(" ")] : parts;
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
