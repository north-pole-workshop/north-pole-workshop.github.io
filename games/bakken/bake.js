// Step 3, bakken: watch the oven and take each tray out when the needle is in
// the golden zone, then move the cookies to the cooling rack with the wooden spatula.

import {
  track, glide, flash, clamp, sleep,
  cookieMarkup, spatulaMarkup, savedCookieShapes, SPARKLE, NS,
  sfx, buzz,
} from "../kitchen/kitchen.js";

export const name = "Bakken";

const GOLDEN = [0.55, 0.75];          // the golden zone on the gauge
const SPEEDS = [1 / 6.5, 1 / 4.8];    // tray 1 bakes slower than tray 2

// Six cookies on the tray, seen from the front (squashed a little for depth)
const TRAY = [[228, 410, 0.44], [300, 410, 0.44], [372, 410, 0.44], [214, 440, 0.5], [300, 440, 0.5], [386, 440, 0.5]];

// The cooling rack: where the cookies start (on the tray) and where they go
const SPOTS = [[95, 190], [225, 190], [95, 330], [225, 330], [95, 470], [225, 470]];
const SLOTS = [[377, 190], [509, 190], [377, 330], [509, 330], [377, 470], [509, 470]];

/** Play the step. Resolves with { heading, stars, detail } once all six cookies are cooling. */
export function play({ chef, meter }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const ovenScene = document.getElementById("oven-scene");
    const rackScene = document.getElementById("rack-scene");
    const ovenCookies = document.getElementById("oven-cookies");
    const needle = document.getElementById("needle");
    const takeOut = document.getElementById("take-out");
    const controls = document.getElementById("controls");

    const shapes = savedCookieShapes();

    let round = 0;
    let doneness = 0;
    let running = false;
    let lastTime = 0;
    let lastTick = 0;
    let tries = 0;
    let misses = 0;
    const accuracy = [];

    // ---------- The oven ----------

    ovenCookies.innerHTML = TRAY.map(([x, y, s], i) =>
      `<g transform="translate(${x} ${y}) scale(${s} ${(s * 0.62).toFixed(3)})">${cookieMarkup(shapes[i], { layers: true })}</g>`).join("");

    controls.hidden = false;
    chef.say("De oven in! Tik op „Haal ze eruit!” als de naald in het goudbruine vak staat.", "wow");

    function startRound() {
      doneness = 0;
      running = true;
      lastTime = performance.now();
      ovenScene.classList.remove("oven-off");
      drawOven();
      takeOut.disabled = false;
      requestAnimationFrame(tick);
    }

    function tick(now) {
      if (!running) return;
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;
      // the heat wobbles a little, so it's not too predictable
      doneness += dt * SPEEDS[round] * (1 + 0.3 * Math.sin(now / 280));
      // the oven timer ticks
      if (now - lastTick > 500) {
        lastTick = now;
        sfx("tick");
      }
      drawOven();
      if (doneness >= 1) {
        burnt();
        return;
      }
      requestAnimationFrame(tick);
    }

    function drawOven() {
      needle.setAttribute("transform", `translate(${(-220 + 440 * clamp(doneness)).toFixed(1)} 0)`);
      ovenCookies.style.setProperty("--gold", clamp((doneness - 0.2) / 0.42).toFixed(3));
      ovenCookies.style.setProperty("--burn", clamp((doneness - 0.74) / 0.26).toFixed(3));
    }

    async function tryTakeOut() {
      if (!running) return;
      tries += 1;
      if (doneness < GOLDEN[0]) {
        misses += 1;
        chef.say(doneness < 0.35 ? "Nog rauw! Geef ze nog wat langer." : "Nog niet, ze zijn nog bleek!", "oops");
        return;
      }
      if (doneness > GOLDEN[1]) {
        burnt();
        return;
      }
      // golden!
      sfx("ding");
      buzz([20, 30, 20]);
      running = false;
      takeOut.disabled = true;
      accuracy.push(Math.abs(doneness - (GOLDEN[0] + GOLDEN[1]) / 2));
      ovenScene.classList.add("oven-off");
      ovenCookies.classList.remove("cookies-hop");
      void ovenCookies.getBoundingClientRect();
      ovenCookies.classList.add("cookies-hop");
      for (const [x, y] of [[230, 380], [370, 370], [300, 330]]) flash(stage, SPARKLE, x, y);
      round += 1;
      meter(round / 2 * 0.6);

      if (round < SPEEDS.length) {
        chef.say("Goudbruin! Hier komt bakplaat twee... deze keer iets heter!", "happy");
        await sleep(1800);
        startRound();
      } else {
        chef.say("Goudbruin! Allebei de bakplaten zijn klaar.", "happy");
        await sleep(1500);
        startCooling();
      }
    }

    async function burnt() {
      sfx("sad");
      running = false;
      takeOut.disabled = true;
      misses += 1;
      chef.say("Oeps, iets te donker! Hier is een nieuwe bakplaat.", "oops");
      await sleep(1600);
      chef.say(`Bakplaat ${round + 1}: wacht op het goudbruine vak!`, "neutral");
      startRound();
    }

    takeOut.onclick = tryTakeOut;
    // tapping the oven works too
    track(stage, ovenScene, { onTap: () => tryTakeOut(), onEnd: () => tryTakeOut() });

    // ---------- The cooling rack ----------

    const used = new Set();
    let moved = 0;

    function buildRack() {
      const grid = document.getElementById("rack-grid");
      let lines = "";
      for (let x = 338; x < 574; x += 26) lines += `<path d="M ${x} 96 V 560"/>`;
      for (let y = 116; y < 566; y += 26) lines += `<path d="M 318 ${y} H 568" opacity="0.6"/>`;
      grid.innerHTML = lines;
      document.getElementById("slots").innerHTML = SLOTS.map(([x, y]) =>
        `<circle cx="${x}" cy="${y}" r="50" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="8 8" opacity="0.55"/>`).join("");
      document.getElementById("spatula").innerHTML = spatulaMarkup();

      const tray = document.getElementById("tray-cookies");
      SPOTS.forEach(([x, y], i) => {
        const el = document.createElementNS(NS, "g");
        el.setAttribute("class", "bake-cookie");
        el.setAttribute("transform", `translate(${x} ${y})`);
        el.innerHTML = cookieMarkup(shapes[i], { fill: "#c47c3c", edge: "#7a4318" });
        tray.append(el);
        makeMovable(el, { x, y });
      });
    }

    function makeMovable(el, home) {
      const spatula = document.getElementById("spatula");
      let offset = { x: 0, y: 0 };

      const carry = (x, y) => {
        el.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(1.06)`);
        spatula.setAttribute("transform", `translate(${x.toFixed(1)} ${(y + 6).toFixed(1)})`);
      };

      const dropOnRack = async (from) => {
        const free = SLOTS.map((s, i) => ({ s, i })).filter(({ i }) => !used.has(i));
        const best = free.sort((a, b) => Math.hypot(a.s[0] - from.x, a.s[1] - from.y) - Math.hypot(b.s[0] - from.x, b.s[1] - from.y))[0];
        used.add(best.i);
        el.classList.add("is-done");
        spatula.setAttribute("opacity", "0");
        await glide(el, { ...from, s: 1.06 }, { x: best.s[0], y: best.s[1] }, 250);
        flash(stage, SPARKLE, best.s[0] + 30, best.s[1] - 30, 700);
        sfx("land");
        moved += 1;
        meter(0.6 + (moved / 6) * 0.4);
        if (moved < 6) chef.say(["Voorzichtig, ze zijn heet!", "Rustig aan, goed zo.", "Heerlijk!"][moved % 3] + ` Nog ${6 - moved} te gaan.`, "happy");
        else done();
      };

      track(stage, el, {
        onStart(p) {
          if (el.classList.contains("is-done")) return false;
          document.getElementById("tray-cookies").append(el);
          el.before(spatula);
          offset = { x: p.x - home.x, y: p.y - home.y };
          spatula.setAttribute("opacity", "1");
          sfx("scrape");
          carry(home.x, home.y);
        },
        onMove(p) {
          carry(p.x - offset.x, p.y - offset.y);
        },
        async onEnd(p) {
          const at = { x: p.x - offset.x, y: p.y - offset.y };
          if (at.x > 305) {
            dropOnRack(at);
          } else {
            spatula.setAttribute("opacity", "0");
            await glide(el, { ...at, s: 1.06 }, home, 250);
            chef.say("Schuif hem naar het afkoelrooster!", "neutral");
          }
        },
        onTap() {
          // a tap lifts it onto the rack too
          dropOnRack(home);
        },
      });
    }

    function startCooling() {
      buildRack();
      ovenScene.style.display = "none";
      rackScene.style.display = "";
      rackScene.classList.add("scene-in");
      controls.hidden = true;
      chef.say("Schuif nu elk koekje met de spatel naar het afkoelrooster.", "wow");
    }

    function done() {
      const firstTry = misses === 0;
      const close = accuracy.every((a) => a < 0.06);
      const stars = firstTry && close ? 3 : misses <= 1 ? 2 : 1;
      chef.say("Ze koelen lekker af. Wat ruiken ze heerlijk!", "happy");
      resolve({
        heading: "Goudbruin!",
        stars,
        detail: firstTry ? "Allebei de bakplaten in één keer perfect." : `Perfect gebakken in ${tries} pogingen.`,
      });
    }

    startRound();
  });
}
