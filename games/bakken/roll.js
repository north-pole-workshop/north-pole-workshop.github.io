// Step 2, rollen en steken: roll the dough out to the dashed line with the
// wooden rolling pin, then stamp out six cookies with the cutters.

import {
  starsFor, track, glide, flash, clamp, lerp, easeOut,
  cookieMarkup, PUFF, SPARKLE, NS,
  sfx, buzz,
} from "../kitchen/kitchen.js";

export const name = "Rollen & steken";

const CENTER = { x: 300, y: 320 };
const START = { w: 150, h: 150, rx: 75 };
const GOAL = { w: 420, h: 320, rx: 26 };
const ROLL_NEEDED = 1700;   // how much rolling (in stage units) flattens it fully
const COOKIES_NEEDED = 6;
const HALF_W = 46;          // a cookie's half width and half height, for fitting
const HALF_H = 50;

/** Play the step. Resolves with { heading, stars, detail } once six cookies are cut. */
export function play({ chef, meter }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const dough = document.getElementById("dough");
    const doughLayer = document.getElementById("dough-layer");
    const target = document.getElementById("target");
    const cookies = document.getElementById("cookies");
    const ghost = document.getElementById("ghost");
    const puffs = document.getElementById("puffs");
    const pin = document.getElementById("pin");
    const grain = document.getElementById("pin-grain");
    const cutterBar = document.getElementById("cutters");

    let phase = "roll";
    let startedAt = null;
    let rolled = 0;
    let size = { ...START };
    let shape = "person";
    const placed = [];

    chef.say("Uitrollen maar! Schuif de deegroller op en neer over het deeg.", "happy");

    // ---------- Phase 1: rolling ----------

    let pinY = 556;
    let lastY = null;
    let rumble = 0;
    let lastDir = 0;
    const said = new Set();

    function placePin(y) {
      pinY = clamp(y, 80, 572);
      pin.setAttribute("transform", `translate(300 ${pinY.toFixed(1)})`);
    }

    function drawDough() {
      dough.setAttribute("x", (CENTER.x - size.w / 2).toFixed(1));
      dough.setAttribute("y", (CENTER.y - size.h / 2).toFixed(1));
      dough.setAttribute("width", size.w.toFixed(1));
      dough.setAttribute("height", size.h.toFixed(1));
      dough.setAttribute("rx", size.rx.toFixed(1));
    }

    function roll(y) {
      if (lastY === null) {
        lastY = y;
        return;
      }
      const dy = y - lastY;
      lastY = y;
      placePin(y);
      grain.setAttribute("transform", `translate(0 ${(((pinY % 14) + 14) % 14 - 14).toFixed(1)})`);

      const top = CENTER.y - size.h / 2 - 30;
      const bottom = CENTER.y + size.h / 2 + 30;
      if (pinY < top || pinY > bottom || Math.abs(dy) < 0.5) return;

      rolled += Math.abs(dy);
      rumble += Math.abs(dy);
      if (rumble > 55) {
        rumble = 0;
        sfx("roll");
      }
      const progress = clamp(rolled / ROLL_NEEDED);
      const e = easeOut(progress);
      size = { w: lerp(START.w, GOAL.w, e), h: lerp(START.h, GOAL.h, e), rx: lerp(START.rx, GOAL.rx, e) };
      drawDough();
      meter(progress * 0.5);

      // a puff of flour when she changes direction
      const dir = Math.sign(dy);
      if (lastDir && dir !== lastDir) {
        flash(puffs, PUFF, lerp(CENTER.x - size.w / 2, CENTER.x + size.w / 2, Math.random()), pinY, 800);
        sfx("poof");
      }
      lastDir = dir;

      for (const [mark, line] of [[0.3, "Mooi gelijkmatig!"], [0.65, "Ga door, je bent bijna bij de lijn!"]]) {
        if (progress >= mark && !said.has(mark)) {
          said.add(mark);
          chef.say(line, "happy");
        }
      }
      if (progress >= 1 && phase === "roll") startCutting();
    }

    // ---------- Phase 2: cutting ----------

    for (const button of cutterBar.querySelectorAll("button")) {
      button.innerHTML = `<svg viewBox="-56 -56 112 112" aria-hidden="true">${cookieMarkup(button.dataset.shape, { fill: "#d9a066", edge: "#8a5226" })}</svg>`;
      button.onclick = () => {
        shape = button.dataset.shape;
        for (const other of cutterBar.querySelectorAll("button")) other.setAttribute("aria-pressed", String(other === button));
        drawGhost();
      };
    }

    function drawGhost() {
      ghost.innerHTML = `<g>${cookieMarkup(shape, { fill: "rgb(255 255 255 / 0.35)", edge: "rgb(255 255 255 / 0.85)" })}</g>`;
    }

    async function startCutting() {
      phase = "cut";
      meter(0.5);
      target.setAttribute("opacity", "0");
      chef.say("Lekker plat! Kies nu een vormpje en tik op het deeg om zes koekjes te steken.", "wow");
      await glide(pin, { x: 300, y: pinY }, { x: 300, y: 590, s: 0.9 }, 400);
      cutterBar.hidden = false;
      drawGhost();
    }

    function fits(p) {
      const left = CENTER.x - size.w / 2 + 4;
      const right = CENTER.x + size.w / 2 - 4;
      const top = CENTER.y - size.h / 2 + 4;
      const bottom = CENTER.y + size.h / 2 - 4;
      if (p.x - HALF_W < left || p.x + HALF_W > right || p.y - HALF_H < top || p.y + HALF_H > bottom) return "edge";
      if (placed.some((c) => Math.hypot(c.x - p.x, c.y - p.y) < 96)) return "close";
      return "ok";
    }

    function showGhost(p) {
      ghost.setAttribute("opacity", "0.9");
      ghost.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      ghost.classList.toggle("is-bad", fits(p) !== "ok");
    }

    function stamp(p) {
      if (phase !== "cut") return;
      const verdict = fits(p);
      if (verdict !== "ok") {
        showGhost(p);
        chef.say(verdict === "edge" ? "Hou het hele vormpje op het deeg!" : "Iets verder van de andere koekjes af!", "oops");
        setTimeout(() => ghost.setAttribute("opacity", "0"), 500);
        return;
      }
      ghost.setAttribute("opacity", "0");
      const wrap = document.createElementNS(NS, "g");
      const tilt = (Math.random() * 16 - 8).toFixed(1);
      wrap.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${tilt})`);
      wrap.innerHTML = `<g class="k-stamp">${cookieMarkup(shape, { fill: "#dba468", edge: "#8a5226" })}</g>`;
      cookies.append(wrap);
      placed.push({ x: p.x, y: p.y, shape });
      sfx("stamp");
      buzz(12);

      const left = COOKIES_NEEDED - placed.length;
      meter(0.5 + (placed.length / COOKIES_NEEDED) * 0.5);
      if (left > 0) chef.say(left === 1 ? "Nog eentje!" : `${["Mooi gestoken!", "Schattig!", "Perfecte vorm!"][placed.length % 3]} Nog ${left} te gaan.`, "happy");
      else done();
    }

    function done() {
      phase = "done";
      const seconds = (performance.now() - startedAt) / 1000;
      // remember her cookie shapes, so they go into the oven and onto the platter
      try {
        localStorage.setItem("secret-santa-cookies", JSON.stringify(placed.map((c) => c.shape)));
      } catch {
        // fine, the next steps use a mix of shapes
      }
      chef.say("Zes koekjes! Even het extra deeg weghalen...", "happy");
      cutterBar.hidden = true;
      doughLayer.setAttribute("opacity", "0");
      cookies.classList.add("is-lifted");
      for (const c of placed.slice(0, 3)) flash(stage, SPARKLE, c.x + 30, c.y - 30);
      resolve({
        heading: "Koekjes gestoken!",
        stars: starsFor(seconds, 35, 60),
        detail: `Uitgerold en gestoken in ${Math.round(seconds)} seconden.`,
      });
    }

    // ---------- One touch handler for the whole board ----------

    let gesture = null; // the phase this touch started in

    track(stage, stage, {
      onStart(p) {
        if (phase === "done") return false;
        startedAt ??= performance.now();
        gesture = phase;
        if (phase === "roll") {
          lastY = null;
          roll(p.y);
        } else {
          showGhost(p);
        }
      },
      onMove(p) {
        if (phase === "roll") roll(p.y);
        else if (phase === "cut" && gesture === "cut") showGhost(p);
      },
      onEnd(p) {
        // a touch that finished the rolling shouldn't also cut a cookie
        if (phase === "cut" && gesture === "cut") stamp(p);
        lastY = null;
      },
      onTap(p) {
        if (phase === "cut" && gesture === "cut") stamp(p);
        else if (phase === "roll") chef.say("Hou de deegroller vast en schuif hem op en neer!", "neutral");
      },
    });

    // With a mouse, show where the cutter will land
    stage.addEventListener("pointermove", (event) => {
      if (phase !== "cut" || event.pointerType !== "mouse" || event.buttons) return;
      const m = stage.getScreenCTM();
      const pt = new DOMPoint(event.clientX, event.clientY).matrixTransform(m.inverse());
      showGhost({ x: pt.x, y: pt.y });
    });
    stage.addEventListener("pointerleave", () => ghost.setAttribute("opacity", "0"));

    drawDough();
  });
}
