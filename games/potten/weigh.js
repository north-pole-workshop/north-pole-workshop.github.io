// Step 2, Afwegen: every layer on the precision scale, straight into the big
// glass jar. The empty jar weighs 412,6 g, so first TARRA (and again before
// every layer). She holds the jar in her hand to pour: the longer she holds,
// the faster it flows, and a little more trickles out after she lets go. A
// quick tap adds a pinch. Too much? A spoonful back out. "Klaar" when she's
// happy; exactly on the gram and it goes by itself. Stars for how close.

import { sfx, buzz, sleep, NS, clamp } from "../kitchen/kitchen.js";
import { liveEvent } from "../../js/live.js";
import { INGREDIENTS, layersOf, starsForWeight, tolerance, grams } from "./recipes.js";
import { jarMarkup, giftJarMarkup, layerScale, lcdPath, lcdDashes, lcdGhostPath, GIFT, EDGE, patternSize } from "./art.js";
import { titleOf } from "./book.js";

export const name = "Afwegen";

const JAR_WEIGHT = 412.6;  // the empty gift jar on the scale, before TARRA
const POUR_DELAY = 0.12;   // seconds of tilting before anything comes out
const RAMP = 1.1;          // seconds from a trickle to the full flow
const TAP_MS = 220;        // shorter than this is a tap: a pinch
const FRAME_MS = 66;       // the display (and the drawing) update about 15 times a second
const STREAM = { x: -21, top: -250 }; // where the stream falls from, in the jar's own coordinates
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const WAITING = [[44, 620], [104, 620], [496, 620], [556, 620]];

/** Resolves with { heading, stars, detail, weighed } once every layer is in. */
export function play({ chef, meter, full, recipe }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const gift = document.getElementById("gift");
    gift.innerHTML = giftJarMarkup();
    const layersEl = document.getElementById("layers");
    const stream = document.getElementById("stream");
    const pourer = document.getElementById("pourer");
    const pourerJar = document.getElementById("pourer-jar");
    const digits = document.getElementById("lcd-digits");
    const stableDot = document.getElementById("lcd-stable");
    const tare = document.getElementById("tare");
    const targetText = document.getElementById("target");
    const controls = document.getElementById("weigh-controls");
    const doneBtn = document.getElementById("done-btn");
    const spoonBtn = document.getElementById("spoon-btn");
    const waiting = document.getElementById("waiting");
    document.getElementById("lcd-ghost").setAttribute("d", lcdGhostPath());

    const layers = layersOf(recipe, full);
    const perGram = layerScale(layers);
    const weighed = [];
    let inJar = 0;          // grams in the jar
    let tareAt = 0;         // what TARRA took off the reading
    let k = -1;             // the layer she's on
    let layer = null;       // { id, target, grams, el, fill, edge, base }
    let tared = false;
    let pour = null;        // { start, last, flow, pieceDue, sound }
    let trickle = 0;        // grams still to come out after letting go
    let lastDraw = 0;
    let settledAt = 0;
    let shown = null;       // what the display shows
    let finishing = false;
    let saidAlmost = false;
    let lowPress = false;

    // ---------- the scale ----------

    const reading = () => JAR_WEIGHT + inJar - tareAt;

    function showReading(value, stable) {
      const rounded = Math.round(value * 10) / 10;
      if (rounded !== shown) {
        digits.setAttribute("d", lcdPath(rounded));
        shown = rounded;
      }
      stableDot.classList.toggle("is-on", stable);
    }

    function pressTare() {
      if (finishing || pour || trickle > 0) return;
      // halfway through a layer, zeroing would lose count of what's in already
      if (layer && tared && layer.grams > 0) {
        sfx("nope");
        chef.say("Niet nu! Dan raak je de tel kwijt. TARRA pas weer bij de volgende laag.", "oops");
        return;
      }
      tare.classList.remove("is-pressed");
      void tare.getBoundingClientRect();
      tare.classList.add("is-pressed");
      tare.classList.remove("is-due");
      sfx("beep");
      buzz(10);
      tareAt = JAR_WEIGHT + inJar;
      // a real scale shows dashes for a moment before it settles on zero
      digits.setAttribute("d", lcdDashes());
      shown = null;
      setTimeout(() => showReading(reading(), true), 180);
      if (!layer || tared) return;
      tared = true;
      liveEvent("pot-tare", {});
      sayStart();
    }

    tare.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      pressTare();
    });
    tare.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        pressTare();
      }
    });

    // ---------- the jars waiting on the counter, and the one in her hand ----------

    layers.slice(1).forEach(({ id }, i) => {
      const [x, y] = WAITING[i % WAITING.length];
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "waiting-jar");
      g.setAttribute("transform", `translate(${x} ${y}) scale(0.6)`);
      g.dataset.id = id;
      g.innerHTML = jarMarkup(id, { index: i + 1, uid: `wait-${i}` });
      waiting.append(g);
    });

    function holdJar(id, index) {
      const ing = INGREDIENTS[id];
      const s = ing.small ? 1.05 : 0.86;
      const w = ing.small ? 66 : 104;
      const h = ing.small ? 84 : 128;
      const nw = (w * 0.78) / 2;
      // the right corner of its mouth on the pivot, so it pours from there
      pourerJar.setAttribute("transform", `translate(${(-nw * s).toFixed(1)} ${(h * s).toFixed(1)}) scale(${s})`);
      pourerJar.innerHTML = jarMarkup(id, { index, uid: "pourer", fill: 0.8 });
      pourer.classList.remove("is-away");
      pourer.classList.add("is-arriving");
      setTimeout(() => pourer.classList.remove("is-arriving"), 500);
      waiting.querySelector(`[data-id="${id}"]`)?.classList.add("is-taken");
    }

    // ---------- the recipe card ----------

    const title = document.getElementById("card-title");
    title.textContent = recipe.title;
    if (title.getComputedTextLength() > 184) {
      title.setAttribute("textLength", "184");
      title.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
    const lines = document.getElementById("card-lines");
    lines.innerHTML = layers.map(({ id, grams: g }, i) => `
      <g class="card-line" data-i="${i}" transform="translate(0 ${82 + i * 34})">
        <rect class="card-line__mark" x="-96" y="-24" width="192" height="32" rx="6"/>
        <text class="card-line__name" x="-88" y="0">${titleOf(id)}</text>
        <text class="card-line__grams" x="90" y="0">${g} g</text>
      </g>`).join("");
    for (const text of lines.querySelectorAll(".card-line__name")) {
      if (text.getComputedTextLength() > 118) {
        text.setAttribute("textLength", "118");
        text.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    }
    const cardHeight = 70 + layers.length * 34;
    document.getElementById("card-paper").setAttribute("height", cardHeight);
    document.getElementById("card-shadow").setAttribute("height", cardHeight);
    const lineOf = (i) => lines.querySelector(`[data-i="${i}"]`);

    // ---------- one layer at a time ----------

    function startLayer(index) {
      k = index;
      const { id, grams: target } = layers[index];
      const below = weighed.reduce((sum, w) => sum + w.grams * perGram[w.id], 0);
      const base = GIFT.inner.bottom - below;
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "layer");
      g.innerHTML = `<path class="layer__fill" fill="url(#p-${id})"/><path class="layer__edge" stroke="${EDGE[id]}"/>`;
      layersEl.prepend(g); // newer layers behind the older ones (each reaches down to the bottom)
      layer = { id, target, grams: 0, el: g, fill: g.firstChild, edge: g.lastChild, base };
      tared = false;
      saidAlmost = false;
      lowPress = false;
      holdJar(id, index);
      lines.querySelectorAll(".card-line").forEach((line) => line.classList.toggle("is-now", Number(line.dataset.i) === index));
      targetText.textContent = `doel: ${grams(target)}`;
      const tile = patternSize(id);
      stream.innerHTML = `
        <clipPath id="stream-clip"><rect id="stream-rect" x="${STREAM.x - 3}" y="${STREAM.top}" width="6" height="10"/></clipPath>
        <g clip-path="url(#stream-clip)"><rect class="stream__fall" x="${STREAM.x - 14}" y="${STREAM.top - tile * 3}" width="28" height="330" fill="url(#p-${id})" style="--tile: ${tile}px"/></g>`;
      tare.classList.add("is-due");
      drawLayer(0);
      updateButtons();
      meter(index / layers.length);
      liveEvent("pot-layer", { name: titleOf(id), target, n: index + 1, total: layers.length });
      const what = `${target} gram ${INGREDIENTS[id].name}`;
      chef.say(index === 0
        ? `De lege pot weegt ${grams(JAR_WEIGHT)}. Druk eerst op TARRA, dan staat de weegschaal op nul!`
        : `Nu ${what}. Eerst weer op TARRA!`, "neutral");
    }

    function sayStart() {
      const { id, target } = layer;
      const what = `${target} gram ${INGREDIENTS[id].name}`;
      chef.say(k === 0
        ? `Op nul! Nu ${what}. Houd de pot vast om te schenken, laat op tijd los. Tik voor een snufje!`
        : `Op nul! Schenk maar: ${what}.`, "happy");
    }

    function drawLayer(heap) {
      if (!layer) return;
      const height = layer.grams * perGram[layer.id];
      const top = Math.max(GIFT.inner.top + 6, layer.base - height);
      const { left, right, bottom } = GIFT.inner;
      const h = height > 0.5 ? heap : 0;
      const mid = STREAM.x;
      const edge = `M ${left - 4} ${top.toFixed(1)} Q ${((left + mid) / 2).toFixed(1)} ${(top - h * 0.3).toFixed(1)} ${mid} ${(top - h).toFixed(1)} Q ${((mid + right) / 2).toFixed(1)} ${(top - h * 0.3).toFixed(1)} ${right + 4} ${top.toFixed(1)}`;
      layer.fill.setAttribute("d", height > 0.2 ? `${edge} L ${right + 4} ${bottom + 12} L ${left - 4} ${bottom + 12} Z` : "");
      layer.edge.setAttribute("d", height > 0.2 ? edge : "");
      layer.top = top - h;
      const rect = document.getElementById("stream-rect");
      rect?.setAttribute("height", Math.max(0, layer.top - STREAM.top + 4).toFixed(1));
    }

    function add(amount) {
      if (amount <= 0) return;
      layer.grams += amount;
      inJar += amount;
    }

    // ---------- pouring ----------

    const hit = document.getElementById("pour-hit");
    let downAt = 0;

    function startPour() {
      if (!layer || finishing || pour) return;
      if (!tared) {
        pourer.classList.remove("is-refusing");
        void pourer.getBoundingClientRect();
        pourer.classList.add("is-refusing");
        tare.classList.add("is-due", "is-shouting");
        setTimeout(() => tare.classList.remove("is-shouting"), 1200);
        sfx("nope");
        chef.say(k === 0 ? "Eerst op TARRA drukken! Anders weegt de pot zelf mee." : `Eerst TARRA! Anders telt de ${INGREDIENTS[weighed.at(-1)?.id ?? layer.id].name} mee.`, "oops");
        return;
      }
      downAt = performance.now();
      pour = { start: downAt, last: downAt, flow: 0, pieceDue: nextPiece(), sound: 0 };
      pourer.classList.add("is-pouring");
      spoonBtn.hidden = true;
      updateButtons();
      if (!loopRunning) requestAnimationFrame(loop);
    }

    function stopPour() {
      if (!pour) return;
      const held = performance.now() - downAt;
      const ing = INGREDIENTS[layer.id];
      if (held < TAP_MS) {
        // a tap: a pinch (of pieces: one piece)
        const [lo, hi] = ing.pinch;
        const pinch = lo + Math.random() * (hi - lo);
        const already = layer.grams - (pour.addedFrom ?? layer.grams);
        trickle += Math.max(0, pinch - Math.max(0, already));
        sfx("pour", ing.kind, 0.3);
        stream.classList.add("is-on");
        pourer.classList.add("is-pinching");
        setTimeout(() => pourer.classList.remove("is-pinching"), 260);
      } else {
        trickle += pour.flow * 0.07; // what's still on its way out when she lets go
      }
      pour = null;
      pourer.classList.remove("is-pouring");
      settledAt = 0;
      if (!loopRunning) requestAnimationFrame(loop);
    }

    function nextPiece() {
      const [lo, hi] = INGREDIENTS[layer.id].pinch;
      return lo + Math.random() * (hi - lo);
    }

    hit.addEventListener("pointerdown", (event) => {
      if (event.button > 0) return;
      event.preventDefault();
      hit.setPointerCapture?.(event.pointerId);
      startPour();
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) hit.addEventListener(type, stopPour);
    hit.addEventListener("keydown", (event) => {
      if ((event.key === " " || event.key === "Enter") && !event.repeat) {
        event.preventDefault();
        startPour();
      }
    });
    hit.addEventListener("keyup", (event) => {
      if (event.key === " " || event.key === "Enter") stopPour();
    });
    // holding a finger down is the point here: no long-press menu
    stage.addEventListener("contextmenu", (event) => event.preventDefault());

    // ---------- the loop: grams flowing, the display, the drawing ----------

    let loopRunning = false;
    let lastNow = 0;

    function loop(now) {
      loopRunning = true;
      const dt = lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      const ing = layer ? INGREDIENTS[layer.id] : null;
      let flowing = false;

      if (pour && ing) {
        const t = (now - pour.start) / 1000;
        pour.addedFrom ??= layer.grams;
        const ramp = clamp((t - POUR_DELAY) / RAMP);
        pour.flow = t < POUR_DELAY ? 0 : ing.flow * (0.12 + 0.88 * ramp ** 1.4);
        let amount = pour.flow * dt;
        if (ing.kind === "pieces") {
          // pieces come out one at a time: the reading jumps by a piece
          pour.carry = (pour.carry ?? 0) + amount;
          amount = 0;
          while (pour.carry >= pour.pieceDue) {
            pour.carry -= pour.pieceDue;
            amount += pour.pieceDue;
            pour.pieceDue = nextPiece();
          }
        }
        add(amount);
        flowing = pour.flow > 0;
        stream.classList.toggle("is-on", flowing);
        if (flowing && now - pour.sound > 150) {
          pour.sound = now;
          sfx("pour", ing.kind, pour.flow / ing.flow);
        }
        // way too much: stop for her
        if (layer.grams > layer.target * 1.7 + 2) {
          stopPour();
          chef.say("Ho ho ho! Stop maar, dat is veel te veel!", "oops");
        } else if (!saidAlmost && layer.grams > layer.target * 0.8 && layer.grams < layer.target) {
          saidAlmost = true;
          chef.say("Bijna... laat los!", "wow");
        }
      } else if (trickle > 0 && ing) {
        const step = Math.min(trickle, Math.max(0.05, trickle * dt * 9));
        add(step);
        trickle -= step;
        if (trickle < 0.01) trickle = 0;
        flowing = trickle > 0;
      }

      const busy = Boolean(pour) || trickle > 0;
      if (!busy) {
        stream.classList.remove("is-on");
        settledAt ||= now;
      }
      if (now - lastDraw >= FRAME_MS || !busy) {
        lastDraw = now;
        const jitter = flowing ? (Math.random() - 0.5) * 0.3 : 0;
        const stable = !busy && now - settledAt > 380;
        showReading(reading() + jitter, stable);
        const fraction = pour && ing ? pour.flow / ing.flow : 0;
        drawLayer(busy ? 3 + 7 * fraction : 2.5);
        const rect = document.getElementById("stream-rect");
        if (rect) {
          const width = 5 + 11 * fraction + (ing?.kind === "pieces" ? 6 : 0);
          rect.setAttribute("x", (STREAM.x - width / 2).toFixed(1));
          rect.setAttribute("width", width.toFixed(1));
        }
      }

      if (busy || now - settledAt < 420) {
        requestAnimationFrame(loop);
        return;
      }
      loopRunning = false;
      lastNow = 0;
      afterPour();
    }

    // ---------- after a pour: how close is she? ----------

    function afterPour() {
      if (!layer || finishing) return;
      showReading(reading(), true);
      updateButtons();
      const { target } = layer;
      const now = Math.round(layer.grams * 10) / 10;
      const diff = now - target;
      const { perfect, good } = tolerance(target, layer.id);
      spoonBtn.hidden = !(diff > perfect);
      if (Math.abs(diff) < 0.05) {
        chef.say(`Precies ${grams(target)}! Op de gram!`, "wow");
        sfx("sparkle");
        buzz([20, 40, 20]);
        finishing = true;
        setTimeout(() => accept(true), reducedMotion ? 300 : 1100);
      } else if (Math.abs(diff) <= perfect) {
        chef.say(diff < 0 ? "Bijna precies! Nog een snufje, of tik op Klaar." : "Een tikje over, maar bijna precies! Tik op Klaar.", "happy");
      } else if (diff < 0) {
        const [lo, hi] = INGREDIENTS[layer.id].pinch;
        const pinches = -diff / ((lo + hi) / 2);
        chef.say(-diff <= good
          ? `Nog ${grams(-diff)}. Een paar snufjes, of tik op Klaar.`
          : pinches > 6 ? `Nog ${grams(-diff)} erbij! Houd de pot nog even kort vast.` : `Nog ${grams(-diff)} erbij! Tik voor een snufje.`, "neutral");
      } else {
        chef.say(diff <= good ? `${grams(diff)} te veel. Schep er wat uit met de lepel, of tik op Klaar.` : `Oeps, ${grams(diff)} te veel! Schep er wat uit met de lepel.`, "oops");
      }
    }

    function updateButtons() {
      const busy = Boolean(pour) || trickle > 0;
      doneBtn.disabled = !layer || layer.grams <= 0 || busy || finishing;
    }

    spoonBtn.addEventListener("click", () => {
      if (!layer || pour || trickle > 0 || finishing) return;
      const [lo, hi] = INGREDIENTS[layer.id].spoon;
      const out = Math.min(layer.grams, lo + Math.random() * (hi - lo));
      layer.grams -= out;
      inJar -= out;
      sfx("scrape");
      buzz(10);
      settledAt = performance.now();
      drawLayer(2.5);
      showReading(reading(), false);
      if (!loopRunning) requestAnimationFrame(loop);
    });

    doneBtn.addEventListener("click", () => {
      if (!layer || doneBtn.disabled || finishing) return;
      if (layer.grams < layer.target * 0.5 && !lowPress) {
        lowPress = true;
        chef.say(`Dat is nog maar ${grams(layer.grams)}... er moet ${layer.target} gram in! Nog wat erbij?`, "oops");
        return;
      }
      finishing = true;
      accept(false);
    });

    // ---------- a layer done ----------

    async function accept(exact) {
      const { id, target } = layer;
      const amount = Math.round(layer.grams * 10) / 10;
      const stars = starsForWeight(amount, target, id);
      weighed.push({ id, grams: amount, target, stars });
      updateButtons();
      spoonBtn.hidden = true;
      sfx("beep");
      setTimeout(() => sfx("beep"), 140);
      const line = lineOf(k);
      line.classList.remove("is-now");
      line.classList.add("is-done", `is-${stars}`);
      line.querySelector(".card-line__grams").textContent = grams(amount);
      liveEvent("pot-weighed", { name: titleOf(id), grams: amount, target, stars, exact: exact || Math.abs(amount - target) < 0.05 });
      if (!exact) chef.say(stars === 3 ? "Perfect afgewogen!" : stars === 2 ? "Netjes!" : "Een beetje anders... maar lekker wordt het toch!", stars === 3 ? "wow" : "happy");
      drawLayer(2.5);
      pourer.classList.add("is-away");
      tare.classList.remove("is-due");
      await sleep(reducedMotion ? 300 : 1200);
      finishing = false;
      layer = null;
      stage.querySelector(".pour-hint")?.classList.add("is-done"); // she knows how it works now
      if (k + 1 < layers.length) {
        startLayer(k + 1);
        return;
      }
      // every layer in
      meter(1);
      controls.hidden = true;
      targetText.textContent = "";
      const average = weighed.reduce((sum, w) => sum + w.stars, 0) / weighed.length;
      const total = Math.max(1, Math.min(3, Math.round(average)));
      const spotOn = weighed.filter((w) => w.stars === 3).length;
      chef.say(spotOn === weighed.length ? "Alle lagen op de gram! Wat een weegkampioen." : "Alle lagen erin! Kijk eens hoe mooi.", "wow");
      await sleep(reducedMotion ? 300 : 1400);
      resolve({
        heading: total === 3 ? "Op de gram!" : total === 2 ? "Mooi afgewogen!" : "Alles erin!",
        stars: total,
        detail: spotOn === weighed.length
          ? `Alle ${weighed.length} lagen precies goed afgewogen.`
          : `${spotOn} van de ${weighed.length} lagen precies goed. ${weighed.filter((w) => w.stars < 3).map((w) => `${titleOf(w.id)}: ${grams(w.grams)} (doel ${w.target} g)`).join(", ")}.`,
        weighed,
      });
    }

    // for the tests (and dev mode): what's on the scale right now
    if (window.__POT_TEST || new URLSearchParams(location.search).has("dev")) {
      window.__pot = {
        state: () => ({ k, id: layer?.id, grams: layer?.grams ?? 0, target: layer?.target ?? 0, tared, busy: Boolean(pour) || trickle > 0, shown, finishing }),
      };
    }

    // ---------- go ----------

    controls.hidden = false;
    spoonBtn.hidden = true;
    doneBtn.disabled = true;
    // the jar is set on the scale: the display wakes up and shows its weight
    showReading(0, false);
    setTimeout(() => {
      showReading(reading(), true);
      sfx("beep");
    }, reducedMotion ? 0 : 600);
    startLayer(0);
  });
}
