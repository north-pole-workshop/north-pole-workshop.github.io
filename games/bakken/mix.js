// Step 1, deeg maken: drag (or tap) every ingredient into the bowl, then stir
// in circles with the wooden spoon until the dough comes together.

import {
  starsFor, track, glide, flash, clamp, parseTranslate,
  spoonMarkup, PUFF, SPARKLE, NS,
  sfx, buzz, chefName,
} from "../kitchen/kitchen.js";

export const name = "Deeg maken";

const BOWL = { x: 300, y: 345, r: 150 };
const TURNS_NEEDED = 5;

// What each ingredient looks like once it's in the bowl, and what the chef says
const IN_BOWL = {
  flour: { at: "-48 -40", say: "Bloem erin!", markup: `<path d="M -40 10 Q -34 -30 0 -32 Q 36 -30 40 8 Q 20 30 0 26 Q -22 30 -40 10 Z" fill="#fffdf8"/>` },
  butter: { at: "48 -52", rot: 16, say: "Boter, mmm!", markup: `<rect x="-28" y="-18" width="56" height="36" rx="6" fill="#f7d978"/><rect x="-28" y="-18" width="56" height="10" rx="4" fill="#fbe9a9"/>` },
  sugar: { at: "56 40", say: "Een flinke schep suiker.", markup: `<circle r="32" fill="#b97838"/><circle cx="-9" cy="-8" r="2.5" fill="#d9a066"/><circle cx="10" cy="6" r="2.5" fill="#8f5726"/><circle cx="-4" cy="12" r="2" fill="#d9a066"/>` },
  egg: { at: "-56 48", say: "Krak!", markup: `<path d="M -30 0 Q -30 -28 0 -30 Q 32 -28 30 2 Q 26 30 0 28 Q -28 28 -30 0 Z" fill="#fffaf0"/><circle r="15" fill="#f6b93b"/><circle cx="-4" cy="-5" r="4" fill="#fbd885"/>` },
  spices: { at: "0 -2", say: "Gember en kaneel!", markup: `<circle r="26" fill="#b5602e" opacity="0.92"/><circle cx="-9" cy="-6" r="2.4" fill="#7c3a17"/><circle cx="8" cy="9" r="2.2" fill="#7c3a17"/>` },
  honey: { at: "6 88", say: "Een scheutje honing.", markup: `<ellipse rx="44" ry="24" fill="#e7a835"/><ellipse cx="-14" cy="-8" rx="12" ry="5" fill="#fff3c4" opacity="0.7"/>` },
};

/** Play the step. Resolves with { heading, stars, detail } when the dough is done. */
export function play({ chef, meter }) {
  return new Promise((resolve) => {
    const stage = document.getElementById("stage");
    const blobs = document.getElementById("blobs");
    const mix = document.getElementById("mix");
    const dough = document.getElementById("dough");
    const swirl = document.getElementById("swirl");
    const ball = document.getElementById("ball");
    const spoon = document.getElementById("spoon");
    document.getElementById("spoon-art").innerHTML = spoonMarkup();

    let startedAt = null;
    let added = 0;
    let phase = "add";

    chef.say(`Ik ben chef ${chefName}! We gaan peperkoekjes bakken. Sleep alles in de kom.`, "happy");

    // ---------- Phase 1: ingredients into the bowl ----------

    for (const item of stage.querySelectorAll(".ingredient")) {
      const home = parseTranslate(item.getAttribute("transform"));
      let grabOffset = { x: 0, y: 0 };
      let lastX = 0;
      let tilt = 0; // it leans into the way it's carried, like something held by one corner

      track(stage, item, {
        onStart(p) {
          if (phase !== "add" || item.classList.contains("is-used")) return false;
          startedAt ??= performance.now();
          stage.append(item); // on top of the bowl while dragged
          grabOffset = { x: p.x - home.x, y: p.y - home.y };
          lastX = p.x;
          tilt = 0;
          item.classList.add("is-held");
          sfx("grab", item.dataset.kind);
        },
        onMove(p) {
          tilt += (clamp((p.x - lastX) * 1.8, -16, 16) - tilt) * 0.3;
          lastX = p.x;
          item.setAttribute("transform", `translate(${(p.x - grabOffset.x).toFixed(1)} ${(p.y - grabOffset.y).toFixed(1)}) rotate(${tilt.toFixed(1)}) scale(1.1)`);
        },
        async onEnd(p) {
          item.classList.remove("is-held");
          const at = { x: p.x - grabOffset.x, y: p.y - grabOffset.y };
          if (Math.hypot(at.x - BOWL.x, at.y - BOWL.y) < BOWL.r) {
            addToBowl(item);
          } else {
            await glide(item, { ...at, r: tilt, s: 1.1 }, home, 300);
            chef.say("Laat het in de kom vallen!", "neutral");
            sfx("tug");
          }
        },
        async onTap() {
          // a tap sends it flying into the bowl (it was picked up in onStart)
          sfx("whoosh");
          await glide(item, home, { x: BOWL.x, y: BOWL.y - 20, s: 0.8 }, 420, 80);
          item.classList.remove("is-held");
          addToBowl(item);
        },
      });
    }

    function addToBowl(item) {
      if (item.classList.contains("is-used")) return;
      item.classList.add("is-used");
      const kind = item.dataset.kind;
      const look = IN_BOWL[kind];

      const wrap = document.createElementNS(NS, "g");
      wrap.setAttribute("transform", `translate(${look.at}) rotate(${look.rot ?? 0})`);
      wrap.innerHTML = `<g class="k-plop">${look.markup}</g>`;
      blobs.append(wrap);
      flash(stage, kind === "flour" ? PUFF : SPARKLE, BOWL.x + Number(look.at.split(" ")[0]), BOWL.y + Number(look.at.split(" ")[1]));

      sfx("ingredient", kind); // each one its own sound: pfff, a slap, crystals, krak!, shakes, a glug (js/audio.js)
      buzz(10);
      // the bowl gives a little bounce as it lands (two classes, so it plays every time)
      const body = stage.querySelector(".bowl-body");
      const odd = added % 2 === 0;
      body?.classList.toggle("is-plop-a", odd);
      body?.classList.toggle("is-plop-b", !odd);
      added += 1;
      meter(added / 6 * 0.3);
      if (added < 6) {
        chef.say(`${look.say} Nog ${6 - added} te gaan.`, "happy");
      } else {
        startStirring();
      }
    }

    // ---------- Phase 2: stir with the wooden spoon ----------

    let turned = 0;        // radians stirred so far
    let spin = 0;          // how far the mixture has turned, in degrees
    let lastAngle = null;
    let swishTurn = 0;
    const said = new Set();

    async function startStirring() {
      phase = "stir";
      chef.say("Alles zit erin! Nu roeren: teken rondjes in de kom.", "wow");
      swirl.querySelector("path").setAttribute("d", spiralPath());
      spoon.classList.remove("spoon-rest");
      await glide(spoon, { x: 560, y: 592, r: 90 }, { x: BOWL.x + 70, y: BOWL.y, r: 0 }, 500, 60);
      placeSpoon(BOWL.x + 70, BOWL.y);
      sfx("grab", "spoon"); // the wooden spoon goes into the bowl
    }

    track(stage, stage, {
      onStart(p) {
        if (phase !== "stir") return false;
        lastAngle = null;
        stirTo(p);
      },
      onMove(p) {
        stirTo(p);
      },
      onEnd() {
        lastAngle = null;
      },
      onTap() {
        if (phase === "stir") chef.say("Hou je vinger op het scherm en draai maar rondjes!", "neutral");
      },
    });

    function stirTo(p) {
      if (phase !== "stir") return;
      const dx = p.x - BOWL.x;
      const dy = p.y - BOWL.y;
      const dist = Math.hypot(dx, dy);
      const inside = dist < BOWL.r + 20;
      if (inside) placeSpoon(p.x, p.y);
      if (!inside || dist < 24) {
        lastAngle = null;
        return;
      }

      const angle = Math.atan2(dy, dx);
      if (lastAngle !== null) {
        let delta = angle - lastAngle;
        if (delta > Math.PI) delta -= Math.PI * 2;
        if (delta < -Math.PI) delta += Math.PI * 2;
        turned += Math.abs(delta);
        spin += (delta * 180) / Math.PI;
        swishTurn += Math.abs(delta);
        const progress = clamp(turned / (TURNS_NEEDED * Math.PI * 2));
        // the spoon in the dough: a bit of sound every so far round, so it keeps
        // going while she stirs (gritty at first, thick and soft at the end)
        if (swishTurn > 0.75) {
          swishTurn = 0;
          sfx("stir", progress);
        }
        showMixing(progress);
      }
      lastAngle = angle;
    }

    function placeSpoon(x, y) {
      const outward = Math.atan2(y - BOWL.y, x - BOWL.x) * (180 / Math.PI);
      spoon.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(outward - 90).toFixed(1)})`);
    }

    function showMixing(progress) {
      mix.setAttribute("transform", `rotate(${spin.toFixed(1)})`);
      blobs.setAttribute("opacity", clamp(1 - progress * 1.2).toFixed(2));
      dough.setAttribute("opacity", clamp(progress * 1.35).toFixed(2));
      swirl.setAttribute("opacity", (clamp(progress * 1.8) * clamp((1 - progress) * 4)).toFixed(2));
      meter(0.3 + progress * 0.7);

      for (const [mark, line] of [[0.25, "Goed zo, blijf roeren!"], [0.5, "Halverwege!"], [0.8, "Bijna glad!"]]) {
        if (progress >= mark && !said.has(mark)) {
          said.add(mark);
          chef.say(line, "happy");
        }
      }
      if (progress >= 1) done();
    }

    function done() {
      if (phase === "done") return;
      phase = "done";
      const seconds = (performance.now() - startedAt) / 1000;
      chef.say("Prrrfect deeg!", "happy");
      sfx("dough");
      ball.setAttribute("opacity", "1");
      ball.querySelector(".ball-shape").classList.add("ball-in");
      dough.setAttribute("opacity", "0");
      swirl.setAttribute("opacity", "0");
      glide(spoon, { ...parseTranslate(spoon.getAttribute("transform")), r: 0 }, { x: 560, y: 592, r: 90 }, 600, 60);
      for (const [dx, dy] of [[-70, -60], [80, -40], [10, 90]]) flash(stage, SPARKLE, BOWL.x + dx, BOWL.y + dy);

      resolve({
        heading: "Prrrfect deeg!",
        stars: starsFor(seconds, 30, 50),
        detail: `Gemengd in ${Math.round(seconds)} seconden.`,
      });
    }
  });
}

function spiralPath(turns = 2.6, r0 = 14, r1 = 128, steps = 150) {
  let d = "";
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * turns * Math.PI * 2;
    const r = r0 + (r1 - r0) * t;
    d += `${i ? "L" : "M"} ${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)} `;
  }
  return d;
}
