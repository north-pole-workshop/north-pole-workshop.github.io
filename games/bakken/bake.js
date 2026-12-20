// Step 3, bakken. The oven bakes unevenly: each of the six cookies turns
// golden brown in its own time, and she taps it out right then, before it
// gets too dark (a twinkle shows when one is ready). The full version (when
// she plays the game again) then has her move them to the cooling rack with
// the wooden spatula.
//
// The browning itself is a CSS animation per cookie (times set below), so
// nothing is redrawn every frame, and the family's watch page shows it just
// as smoothly.

import {
  track, glide, flash, clamp, sleep,
  cookieMarkup, spatulaMarkup, savedCookieShapes, SPARKLE, PUFF, NS,
  sfx, buzz,
} from "../kitchen/kitchen.js";
import { liveEvent } from "../../js/live.js";

export const name = "Bakken";

const START = 0.3;             // how done a cookie is when it goes in: pale
const GOLDEN = [0.55, 0.78];   // golden brown: take it out now
const BURNT = 1;               // and this is too far
const GOLD_FULL = 0.62;        // (the golden colour is complete here)
const DARK_FROM = 0.74;        // (and the dark colour starts here)

// The timing. First a moment to read what to do (the cookies sit there pale),
// then one cookie after another starts to brown. Each takes about 2.7 seconds
// to turn golden, stays golden for about 2.5, and has another 2.4 before it
// burns; the next one starts about 1.5 seconds after the one before. About
// 15 seconds in all.
const READ_FIRST = 3.2;        // seconds before the first one starts to brown
const NEXT_EVERY = 1.55;       // seconds between one cookie and the next (and up to SPREAD more)
const SPREAD = 0.35;
const SPEED = [0.085, 0.1];    // how fast they bake: doneness per second, slowest and fastest

// three cookies on each shelf, in oven coordinates (the last number is the size)
const OVEN = [[214, 300, 0.68], [300, 300, 0.68], [386, 300, 0.68], [214, 404, 0.72], [300, 404, 0.72], [386, 404, 0.72]];
// where they land on the counter, left to right
const LANDING = [86, 171, 257, 343, 429, 514].map((x) => [x, 602]);
const LOOK = {
  golden: { fill: "#c47c3c", edge: "#7a4318" },
  dark: { fill: "#93552a", edge: "#5a3014" },
  burnt: { fill: "#4f2a12", edge: "#2a160a" },
};

// The cooling rack (full version): where the cookies start (on the tray) and where they go
const SPOTS = [[95, 190], [225, 190], [95, 330], [225, 330], [95, 470], [225, 470]];
const SLOTS = [[377, 190], [509, 190], [377, 330], [509, 330], [377, 470], [509, 470]];

/** Play the step. Resolves with { heading, stars, detail } once the cookies are out (and cooling). */
export function play({ chef, meter, full = false }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const ovenScene = document.getElementById("oven-scene");
    const rackScene = document.getElementById("rack-scene");
    const ovenCookies = document.getElementById("oven-cookies");
    const landing = document.getElementById("landing");
    const shapes = savedCookieShapes();
    const share = full ? 0.6 : 1; // the oven's part of the meter

    // ---------- the counter ----------
    landing.innerHTML = LANDING.map(([x, y]) => `<circle class="landing-spot" cx="${x}" cy="${y}" r="27"/>`).join("");

    // ---------- six cookies, each with its own pace ----------
    // They start one after another (in a random order), so there's always one
    // coming up, and hardly ever two at exactly the same moment.
    const now = performance.now();
    const order = shuffle([0, 1, 2, 3, 4, 5]);
    const cookies = OVEN.map(([x, y, size], i) => {
      const k = order.indexOf(i);
      const speed = SPEED[0] + Math.random() * (SPEED[1] - SPEED[0]);                         // doneness per second
      const start = now + (READ_FIRST + k * NEXT_EVERY + Math.random() * SPREAD) * 1000; // when it starts to brown
      return { i, x, y, size, shape: shapes[i], speed, start, out: false, result: null, el: null };
    });

    const at = (cookie, t = performance.now()) => START + cookie.speed * Math.max(0, (t - cookie.start) / 1000);
    const secondsUntil = (cookie, doneness) => ((cookie.start - performance.now()) / 1000) + (doneness - START) / cookie.speed;

    ovenCookies.replaceChildren(...cookies.map((cookie) => {
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "oven-cookie");
      g.dataset.i = String(cookie.i);
      g.setAttribute("transform", `translate(${cookie.x} ${cookie.y})`);
      // (the animated parts are wrapped, so their animations don't undo the size and place)
      g.innerHTML = `
        <rect class="oven-cookie__hit" x="-42" y="-54" width="84" height="94" fill="transparent"/>
        <g class="oven-cookie__wiggle"><g transform="scale(${cookie.size} ${(cookie.size * 0.78).toFixed(3)})">${cookieMarkup(cookie.shape, { layers: true })}</g></g>
        <g transform="translate(22 -28)"><g class="oven-cookie__glint"><path d="M 0 -13 Q 1.5 -1.5 13 0 Q 1.5 1.5 0 13 Q -1.5 1.5 -13 0 Q -1.5 -1.5 0 -13 Z" fill="#fff7d6"/></g></g>`;
      // the timings of its browning, its twinkle while it's golden, and its darkening
      const t = (doneness) => `${secondsUntil(cookie, doneness).toFixed(2)}s`;
      g.style.setProperty("--g-delay", t(START));
      g.style.setProperty("--g-dur", `${((GOLD_FULL - START) / cookie.speed).toFixed(2)}s`);
      g.style.setProperty("--r-delay", t(GOLDEN[0]));
      g.style.setProperty("--r-dur", `${((GOLDEN[1] - GOLDEN[0]) / cookie.speed).toFixed(2)}s`);
      g.style.setProperty("--b-delay", t(DARK_FROM));
      g.style.setProperty("--b-dur", `${((BURNT - DARK_FROM) / cookie.speed).toFixed(2)}s`);
      cookie.el = g;
      return g;
    }));

    ovenScene.classList.remove("oven-off");
    chef.say("Deze oven bakt een beetje scheef! Tik elk koekje eruit zodra het goudbruin is.", "wow");
    liveEvent("bake-oven", {});

    // a music-box note as each one turns golden (it twinkles too), and a burnt one comes out by itself.
    // The very first golden one: Mistletoe says so, in case she's still reading
    const timers = [];
    let toldGolden = false;
    cookies.forEach((cookie, k) => {
      timers.push(setTimeout(() => {
        if (cookie.out) return;
        sfx("note", 2 + (k % 5));
        if (!toldGolden && landed === 0) {
          toldGolden = true;
          chef.say("Kijk, die is goudbruin! Tik hem er nu uit.", "wow");
        }
      }, secondsUntil(cookie, GOLDEN[0]) * 1000));
      timers.push(setTimeout(() => !cookie.out && takeOut(cookie, { auto: true }), (secondsUntil(cookie, BURNT) + 0.45) * 1000));
    });
    // the oven timer ticks
    const ticker = setInterval(() => sfx("tick"), 600);

    if (window.__BAKE_TEST || new URLSearchParams(location.search).has("dev")) window.__bake = { cookies, at }; // for testing

    let landed = 0;
    let earlyTold = 0;
    const counts = { golden: 0, dark: 0, burnt: 0 };

    function takeOut(cookie, { auto = false } = {}) {
      if (cookie.out) return;
      const d = at(cookie);
      if (!auto && d < GOLDEN[0]) {
        // not yet: it wiggles, and Mistletoe says so (not every time)
        cookie.el.classList.remove("is-early");
        void cookie.el.getBoundingClientRect();
        cookie.el.classList.add("is-early");
        sfx("tick");
        if (earlyTold < 3) {
          earlyTold += 1;
          chef.say(d < 0.42 ? "Die is nog bleek! Wacht tot hij goudbruin is." : "Bijna... nog heel even!", "oops");
        }
        return;
      }
      cookie.out = true;
      const result = d <= GOLDEN[1] ? "golden" : d < BURNT ? "dark" : "burnt";
      cookie.result = result;
      counts[result] += 1;
      // keep the colour it has right now
      const g = clamp((Math.min(d, GOLD_FULL) - 0.2) / 0.42);
      const b = clamp((d - DARK_FROM) / (BURNT - DARK_FROM));
      cookie.el.style.setProperty("--gold", g.toFixed(3));
      cookie.el.style.setProperty("--burn", b.toFixed(3));
      cookie.el.classList.add("is-out");

      if (result === "golden") {
        sfx("ding");
        buzz([15, 25, 15]);
        flash(stage, SPARKLE, cookie.x + 18, cookie.y - 30, 700);
        chef.say(pick(["Goudbruin!", "Perfect!", "Precies goed!", "Mmm, goudbruin!"]), "happy");
      } else if (result === "dark") {
        sfx("pop");
        buzz(15);
        chef.say("Net iets te donker... maar nog steeds lekker!", "neutral");
      } else {
        sfx("sad");
        flash(stage, PUFF, cookie.x, cookie.y - 24, 800);
        chef.say(auto ? "Oei, die is verbrand! Die eet ik straks wel op." : "Oei, verbrand! Die is voor mij.", "oops");
      }
      liveEvent("bake-cookie", { result, n: landed + 1, of: cookies.length });

      // out of the oven, onto the counter (in front of everything on its way)
      const [lx, ly] = LANDING[landed];
      landed += 1;
      meter((landed / cookies.length) * share);
      landing.append(cookie.el);
      glide(cookie.el, { x: cookie.x, y: cookie.y, s: 1 }, { x: lx, y: ly - 6, s: 0.46 / cookie.size }, 480, 70).then(() => sfx("land"));
      if (landed === cookies.length) setTimeout(ovenDone, 750);
    }

    // a tap on a cookie (or near one: the nearest still in the oven)
    const onDown = (event) => {
      if (event.button > 0) return;
      const el = event.target.closest?.(".oven-cookie");
      const cookie = el ? cookies[Number(el.dataset.i)] : null;
      if (cookie && !cookie.out) {
        event.preventDefault();
        takeOut(cookie);
      }
    };
    ovenCookies.addEventListener("pointerdown", onDown);

    // the keyboard: Space or Enter takes out the one that's furthest along
    const onKey = (event) => {
      if (event.key !== " " && event.key !== "Enter") return;
      if (event.target.closest?.("button, a, input")) return;
      const inOven = cookies.filter((c) => !c.out);
      if (!inOven.length) return;
      event.preventDefault();
      takeOut(inOven.reduce((best, c) => (at(c) > at(best) ? c : best)));
    };
    addEventListener("keydown", onKey);

    async function ovenDone() {
      clearInterval(ticker);
      timers.forEach(clearTimeout);
      ovenCookies.removeEventListener("pointerdown", onDown);
      removeEventListener("keydown", onKey);
      ovenScene.classList.add("oven-off");
      const golden = counts.golden;
      chef.say(
        golden === 6 ? "Allemaal goudbruin! Jij bent een echte bakker." : golden >= 4 ? "Bijna allemaal goudbruin. Heerlijk!" : "Ze zijn eruit! En ze ruiken heerlijk.",
        golden >= 4 ? "happy" : "neutral",
      );
      await sleep(1700);
      if (full) startCooling();
      else finish();
    }

    // ---------- the cooling rack (the full version) ----------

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
      // each one looking the way it came out of the oven
      cookies.forEach((cookie, k) => {
        const [x, y] = SPOTS[k];
        const el = document.createElementNS(NS, "g");
        el.setAttribute("class", "bake-cookie");
        el.setAttribute("transform", `translate(${x} ${y})`);
        el.innerHTML = cookieMarkup(cookie.shape, LOOK[cookie.result ?? "golden"]);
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
        el.classList.remove("is-held");
        el.classList.add("is-done");
        spatula.setAttribute("opacity", "0");
        await glide(el, { ...from, s: 1.06 }, { x: best.s[0], y: best.s[1] }, 250);
        flash(stage, SPARKLE, best.s[0] + 30, best.s[1] - 30, 700);
        sfx("land");
        moved += 1;
        meter(0.6 + (moved / 6) * 0.4);
        if (moved < 6) chef.say(["Voorzichtig, ze zijn heet!", "Rustig aan, goed zo.", "Heerlijk!"][moved % 3] + ` Nog ${6 - moved} te gaan.`, "happy");
        else finish();
      };

      track(stage, el, {
        onStart(p) {
          if (el.classList.contains("is-done")) return false;
          document.getElementById("tray-cookies").append(el);
          el.before(spatula);
          offset = { x: p.x - home.x, y: p.y - home.y };
          spatula.setAttribute("opacity", "1");
          sfx("scrape");
          el.classList.add("is-held");
          carry(home.x, home.y);
        },
        onMove(p) {
          carry(p.x - offset.x, p.y - offset.y);
        },
        async onEnd(p) {
          el.classList.remove("is-held");
          const spot = { x: p.x - offset.x, y: p.y - offset.y };
          if (spot.x > 305) {
            dropOnRack(spot);
          } else {
            spatula.setAttribute("opacity", "0");
            await glide(el, { ...spot, s: 1.06 }, home, 250);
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
      chef.say("Schuif nu elk koekje met de spatel naar het afkoelrooster.", "wow");
    }

    // ---------- done ----------

    function finish() {
      const golden = counts.golden;
      const stars = golden === 6 ? 3 : golden >= 4 ? 2 : 1;
      if (full) chef.say("Ze koelen lekker af. Wat ruiken ze heerlijk!", "happy");
      resolve({
        heading: golden === 6 ? "Goudbruin!" : "Gebakken!",
        stars,
        detail: golden === 6 ? "Alle zes de koekjes precies goudbruin." : `${golden} van de 6 koekjes precies goudbruin.`,
      });
    }
  });
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}
