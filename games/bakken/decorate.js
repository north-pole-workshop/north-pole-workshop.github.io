// Step 4, versieren: pipe icing along the dotted line, add candy eyes and
// buttons, shake on sprinkles, then admire the whole platter.

import {
  starsFor, track, flash, clamp, sleep, easeOut,
  cookieMarkup, decorationsMarkup, savedCookieShapes, SPARKLE, NS,
  sfx, buzz,
} from "../kitchen/kitchen.js";

export const name = "Versieren";

const INSET = 17;        // how far inside the edge the icing line runs
const REACH = 26;        // how close her finger must pass to ice a dot
const NEEDED = 0.86;     // share of dots to ice before it counts as done
const SHAKES = 3;
const COLORS = ["#c23048", "#2f7a55", "#f2c14e", "#7fc8f8", "#ffffff", "#ffb4a2"];

const CANDY = [
  { x: 283, y: 160, r: 9, color: "#3b2314" },
  { x: 317, y: 160, r: 9, color: "#3b2314" },
  { x: 300, y: 262, r: 14, color: "#c23048" },
  { x: 300, y: 310, r: 14, color: "#2f7a55" },
  { x: 300, y: 358, r: 14, color: "#e2a73a" },
];

/** Play the step. Resolves with { heading, stars, detail } when the platter is done. */
export function play({ chef, meter }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const outline = document.getElementById("cookie-path");
    const guides = document.getElementById("guides");
    const icing = document.getElementById("icing");
    const icingClean = document.getElementById("icing-clean");
    const candy = document.getElementById("candy");
    const sprinkles = document.getElementById("sprinkles");
    const targets = document.getElementById("targets");
    const shaker = document.getElementById("shaker");
    const shakerJar = document.getElementById("shaker-jar");
    const bag = document.getElementById("bag");
    const decorated = document.getElementById("decorated");
    const platter = document.getElementById("platter");

    const candies = CANDY.map((c) => ({ ...c, done: false }));
    let phase = "ice";
    let startedAt = null;
    let iceSeconds = 0;

    chef.say("Laatste stap: versieren! Spuit glazuur langs de stippellijn.", "wow");

    // ---------- Phase 1: icing along the dotted guide ----------

    const dots = buildGuide();
    let iced = 0;

    function buildGuide() {
      const list = [];
      const total = outline.getTotalLength();
      const near = (x, y) => list.some((d) => Math.hypot(d.x - x, d.y - y) < 10);

      for (let s = 0; s < total; s += 12) {
        const p = outline.getPointAtLength(s);
        const q = outline.getPointAtLength(Math.min(total, s + 1));
        const len = Math.hypot(q.x - p.x, q.y - p.y) || 1;
        // the outline runs clockwise, so "inside" is to the right of travel
        const x = p.x + (-(q.y - p.y) / len) * INSET;
        const y = p.y + ((q.x - p.x) / len) * INSET;
        if (outline.isPointInFill(new DOMPoint(x, y)) && !near(x, y)) list.push({ x, y, part: "edge" });
      }
      // a smile
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const x = (1 - t) ** 2 * 280 + 2 * (1 - t) * t * 300 + t * t * 320;
        const y = (1 - t) ** 2 * 184 + 2 * (1 - t) * t * 206 + t * t * 184;
        list.push({ x, y, part: "smile" });
      }

      guides.innerHTML = list.map((d, i) =>
        `<circle class="guide-dot" data-i="${i}" cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="3.6" fill="#fffaf0" opacity="0.9"/>`).join("");
      list.forEach((d, i) => { d.el = guides.children[i]; });
      return list;
    }

    let stroke = null;
    let strokePoints = [];
    let lastSqueeze = 0;
    let frame = 0;

    function pipe(p) {
      bag.setAttribute("opacity", "1");
      bag.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`);
      strokePoints.push(p);
      const now = performance.now();
      if (now - lastSqueeze > 140) {
        lastSqueeze = now;
        sfx("squeeze");
      }
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          stroke?.setAttribute("d", `M ${strokePoints.map((q) => `${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" L ")}`);
        });
      }

      for (const dot of dots) {
        if (dot.done || Math.hypot(dot.x - p.x, dot.y - p.y) > REACH) continue;
        dot.done = true;
        dot.el.classList.add("is-iced");
        iced += 1;
      }
      const progress = iced / dots.length;
      meter(clamp(progress / NEEDED) * 0.6);
      if (progress > 0.3 && progress < 0.34) chef.say("Rustige handjes! Blijf de stippen volgen.", "happy");
      if (progress > 0.6 && progress < 0.64) chef.say("Wat ziet dat er chic uit!", "happy");
      if (progress >= NEEDED && phase === "ice") finishIcing();
    }

    function finishIcing() {
      phase = "candy";
      iceSeconds = (performance.now() - startedAt) / 1000;
      bag.setAttribute("opacity", "0");
      for (const dot of dots) dot.el.classList.add("is-iced");

      // tidy it up: a clean line of icing along the whole guide
      const edge = dots.filter((d) => d.part === "edge");
      const smile = dots.filter((d) => d.part === "smile");
      const line = (pts, close) => `M ${pts.map((d) => `${d.x.toFixed(1)} ${d.y.toFixed(1)}`).join(" L ")}${close ? " Z" : ""}`;
      icingClean.setAttribute("d", `${line(edge, true)} ${line(smile, false)}`);
      icingClean.classList.add("is-shown");
      sfx("chime");
      icing.setAttribute("opacity", "0.6");

      chef.say("Prachtig glazuur! Tik nu op elk rondje voor de ogen en de knoopjes.", "wow");
      showTargets();
    }

    // ---------- Phase 2: candy eyes and buttons ----------

    let placedCandy = 0;

    function showTargets() {
      targets.innerHTML = candies.map((c, i) =>
        `<g transform="translate(${c.x} ${c.y})"><circle class="candy-target" data-i="${i}" r="${c.r + 8}" fill="rgb(255 255 255 / 0.25)" stroke="#fff" stroke-width="3" stroke-dasharray="5 5"/></g>`).join("");
    }

    function placeCandy(p) {
      let best = null;
      candies.forEach((c, i) => {
        if (c.done) return;
        const d = Math.hypot(c.x - p.x, c.y - p.y);
        if (d < 40 && (!best || d < best.d)) best = { c, i, d };
      });
      if (!best) {
        chef.say("Tik precies op een gestippeld rondje!", "neutral");
        return;
      }
      const { c, i } = best;
      c.done = true;
      targets.querySelector(`[data-i="${i}"]`)?.closest("g")?.remove();
      const wrap = document.createElementNS(NS, "g");
      wrap.setAttribute("transform", `translate(${c.x} ${c.y})`);
      wrap.innerHTML = `<g class="k-plop"><circle r="${c.r}" fill="${c.color}"/><circle cx="${-c.r * 0.35}" cy="${-c.r * 0.35}" r="${c.r * 0.32}" fill="#fff" opacity="0.6"/></g>`;
      candy.append(wrap);
      sfx("pop");
      buzz(10);
      placedCandy += 1;
      meter(0.6 + (placedCandy / candies.length) * 0.2);

      if (placedCandy === 2 && i < 2) chef.say("Hallo, koekje! Nu de knoopjes.", "happy");
      else if (placedCandy < candies.length) chef.say(["Mmm!", "Zo schattig!", "Plop!"][placedCandy % 3], "happy");
      else startSprinkles();
    }

    // ---------- Phase 3: sprinkles ----------

    let shakes = 0;

    async function startSprinkles() {
      phase = "sprinkle";
      await sleep(400);
      chef.say("Als laatste: tik op het strooibusje voor de spikkels!", "wow");
      shaker.setAttribute("opacity", "1");
      shakerJar.classList.add("k-wiggle");
    }

    function shake() {
      if (phase !== "sprinkle") return;
      shakerJar.classList.remove("k-wiggle", "shake");
      void shakerJar.getBoundingClientRect();
      shakerJar.classList.add("shake");
      sfx("shake");

      const box = outline.getBBox();
      let made = 0;
      for (let tries = 0; made < 16 && tries < 200; tries++) {
        const x = box.x + Math.random() * box.width;
        const y = box.y + Math.random() * box.height;
        if (!outline.isPointInFill(new DOMPoint(x, y))) continue;
        if (candies.some((c) => Math.hypot(c.x - x, c.y - y) < c.r + 6)) continue;
        const wrap = document.createElementNS(NS, "g");
        wrap.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(Math.random() * 180)})`);
        const fx = 522 - x;
        const fy = 120 - y;
        wrap.innerHTML = `<rect class="sprinkle" x="-6" y="-2.2" width="12" height="4.4" rx="2.2" fill="${COLORS[made % COLORS.length]}"
          style="--fx: ${fx.toFixed(0)}px; --fy: ${fy.toFixed(0)}px; animation-delay: ${made * 18}ms"/>`;
        sprinkles.append(wrap);
        made += 1;
      }

      shakes += 1;
      meter(0.8 + (shakes / SHAKES) * 0.2);
      if (shakes < SHAKES) chef.say(shakes === 1 ? "Meer! Meer!" : "Nog één keer schudden!", "happy");
      else platterTime();
    }

    // ---------- The end: the whole platter ----------

    async function platterTime() {
      phase = "done";
      shaker.setAttribute("opacity", "0");
      await sleep(700);

      // shrink the big cookie to the middle of the plate
      const start = performance.now();
      await new Promise((done) => {
        const step = (now) => {
          const t = easeOut(clamp((now - start) / 900));
          const s = 1 - 0.42 * t;
          decorated.setAttribute("transform", `translate(${(300 - 300 * s).toFixed(1)} ${(330 - 330 * s).toFixed(1)}) scale(${s.toFixed(3)})`);
          if (t < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      });

      // and her six cookies around it
      const shapes = savedCookieShapes();
      sfx("bells");
      platter.innerHTML = shapes.map((shape, i) => {
        const a = -Math.PI / 2 + Math.PI / 6 + (i * Math.PI) / 3;
        const x = 300 + Math.cos(a) * 196;
        const y = 330 + Math.sin(a) * 196;
        return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(i * 23) % 30 - 15}) scale(0.82)">
          <g class="k-plop" style="animation-delay: ${i * 110}ms">${cookieMarkup(shape, { fill: "#c47c3c", edge: "#7a4318" })}${decorationsMarkup(shape)}</g></g>`;
      }).join("");
      for (const [x, y] of [[180, 160], [430, 170], [300, 560]]) flash(stage, SPARKLE, x, y, 800);

      chef.say("Tadaa! De mooiste peperkoek van de hele Noordpool!", "happy");
      resolve({
        heading: "Je peperkoekjes zijn klaar!",
        stars: starsFor(iceSeconds, 25, 45),
        detail: "Elk koekje helemaal zelf gebakken. Vrolijk kerstfeest!",
        cookie: keepsakeOf(decorated),
      });
    }

    // ---------- Touch handling for the whole plate ----------

    let gesture = null; // the phase this touch started in

    track(stage, stage, {
      onStart(p) {
        if (phase === "done") return false;
        startedAt ??= performance.now();
        gesture = phase;
        if (phase === "ice") {
          stroke = document.createElementNS(NS, "path");
          stroke.setAttribute("class", "icing");
          icing.append(stroke);
          strokePoints = [];
          pipe(p);
        }
      },
      onMove(p) {
        if (phase === "ice" && stroke) pipe(p);
      },
      onEnd(p) {
        stroke = null;
        bag.setAttribute("opacity", "0");
        // a slightly wobbly tap still counts (but not the end of the icing stroke)
        if (phase === "candy" && gesture === "candy") placeCandy(p);
        else if (phase === "sprinkle" && gesture === "sprinkle") shake();
      },
      onTap(p) {
        bag.setAttribute("opacity", "0");
        if (phase !== gesture) return;
        if (phase === "candy") placeCandy(p);
        else if (phase === "sprinkle") shake();
        else if (phase === "ice") chef.say("Hou je vinger op het scherm en volg de stippen!", "neutral");
      },
    });
  });
}

/**
 * Her decorated cookie as it is now, for her Christmas book (boek/): the
 * cookie, her own icing strokes, the candy and the sprinkles, as SVG markup
 * in this stage's units (the cookie's middle is at 300,330). Styles are
 * written onto the shapes, so it draws the same anywhere.
 */
function keepsakeOf(decorated) {
  try {
    const clone = decorated.cloneNode(true);
    clone.querySelector("#guides")?.remove();
    for (const path of clone.querySelectorAll(".icing")) {
      const clean = path.classList.contains("icing-clean");
      if (clean && !path.getAttribute("d")) {
        path.remove();
        continue;
      }
      path.removeAttribute("class");
      for (const [name, value] of Object.entries({ fill: "none", stroke: "#fffaf0", "stroke-width": "10", "stroke-linecap": "round", "stroke-linejoin": "round" })) {
        path.setAttribute(name, value);
      }
    }
    for (const el of clone.querySelectorAll("[class], [style]")) {
      el.removeAttribute("class"); // the plop and sprinkle animations stay here
      el.removeAttribute("style");
    }
    for (const el of clone.querySelectorAll("[id]")) el.removeAttribute("id");
    return clone.innerHTML.replace(/(\d+\.\d)\d+/g, "$1").replace(/\s{2,}/g, " ");
  } catch {
    return null;
  }
}
