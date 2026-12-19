// ==========================================================================
//  The flight at the start of each visit: from where she is (Bonaire) to
//  your house (Rozenburg), just before the front door.
//
//  She taps her boarding pass to board. That tap also switches the sound on
//  (browsers need a tap first). Then the view through her window goes from
//  the pink airport over the turquoise sea, above the clouds into the night,
//  and down through the snow to Rozenburg. About 15 seconds; tapping the
//  window hurries it along.
//
//  The drawing is in index.html (the <div class="flight">), the look and
//  the animations in css/flight.css. Every step adds a class to .flight, so
//  the family's watch page replays it too. The words are in config.flight
//  and below. Set `flight: null` in js/config.js to skip it.
// ==========================================================================

import { config } from "./config.js";
import { sfx, buzz, engineSound, holdMusic } from "./audio.js";
import { liveEvent, setLivePage } from "./live.js";

const FLOWN_KEY = "secret-santa-flown"; // she has flown before: show the "tap to hurry" hint

// Each step of the flight: how long it takes (seconds), how far along the
// map the plane is at its end (%), the engines, and what the captain says.
const STEPS = [
  { name: "taxi", time: 1.6, at: 0, engine: 0.35, say: () => "Welkom aan boord! Riemen vast, daar gaan we." },
  { name: "takeoff", time: 2.5, at: 6, engine: 1, say: (f) => `Dag ${f.from}! Dag flamingo's!` },
  { name: "ocean", time: 3.3, at: 52, engine: 0.55, say: () => "We vliegen over de oceaan. De familie wacht al op je!" },
  { name: "night", time: 2.5, at: 86, engine: 0.5, say: () => "Het wordt donker... bijna in Nederland!" },
  { name: "descent", time: 3.0, at: 100, engine: 0.4, say: (f) => `We dalen naar ${f.to}. Buiten is het ${f.temperature?.to ?? 4} graden, en het sneeuwt!` },
  { name: "landing", time: 1.4, at: 100, engine: 0.6 },
  { name: "landed", time: 2.3, at: 100, engine: 0, say: (f) => `Welkom in ${f.to}! De familie wacht bij de voordeur.` },
];

export function flightWanted() {
  return Boolean(config.flight);
}

/** Shows the flight; calls `onLanded` as it fades out (show the front door then). */
export function showFlight(onLanded) {
  const trip = config.flight;
  const $ = (id) => document.getElementById(id);
  const root = $("flight");
  const pass = $("flight-pass");
  const say = $("flight-say");
  const line = $("flight-line");
  const plane = $("fmap-plane");
  const done = $("fmap-done");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const name = config.recipientName;

  // her details on the pass, the map and the terminal
  // (only when it changes: the clock below asks six times a second, and each
  // change is copied to the family's laptop)
  const fill = (id, text) => {
    const el = $(id);
    if (el && text != null && el.textContent !== String(text)) el.textContent = text;
  };
  fill("pass-name", name);
  fill("pass-from", trip.from);
  fill("pass-from-code", trip.fromCode);
  fill("pass-to", trip.to);
  fill("pass-flight", trip.number);
  fill("pass-seat", trip.seat);
  fill("flight-no", trip.number);
  fill("fmap-from", trip.from);
  fill("fmap-to", trip.to);
  fill("flight-sign", trip.from?.toUpperCase());
  if (trip.temperature) {
    fill("fmap-from-temp", `${trip.temperature.from}°C`);
    fill("fmap-to-temp", `${trip.temperature.to}°C`);
  }
  const totalKm = trip.km ?? 7750;
  const totalMin = trip.minutes ?? 540;
  const from = Number(plane.dataset.from);
  const to = Number(plane.dataset.to);

  holdMusic(true); // the music box starts once she's inside the house
  root.hidden = false;
  setLivePage({ kind: "flight" });
  liveEvent("flight", { step: "gate", from: trip.from, to: trip.to });
  speak(`Hoi ${name}! Klaar voor de Kerstvlucht naar ${trip.to}?`);
  // keyboard users can press Enter; on a phone this would only draw a focus ring
  if (matchMedia("(pointer: fine)").matches) pass.focus({ preventScroll: true });

  let speed = reducedMotion ? 0.6 : 1;
  let skip = null; // ends the current step early
  let started = false;
  let engine = null;
  // the engines here, and on the family's laptop
  const engineTo = (level, seconds) => {
    engine?.set(level, seconds);
    liveEvent("engine", { level, seconds });
  };

  // ---------- the flight map and the numbers under it ----------
  let progress = 0;
  let leg = { from: 0, to: 0, start: 0, ms: 1 };

  function flyTo(percent, seconds) {
    const now = performance.now();
    leg = { from: currentProgress(now), to: percent, start: now, ms: Math.max(1, seconds * 1000) };
    const duration = `${seconds.toFixed(2)}s`;
    plane.style.transitionDuration = duration;
    plane.style.transform = `rotate(${(from + (to - from) * (percent / 100)).toFixed(2)}deg)`;
    done.style.transitionDuration = duration;
    done.style.strokeDashoffset = String(100 - percent);
  }

  function currentProgress(now = performance.now()) {
    const k = Math.min(1, (now - leg.start) / leg.ms);
    return leg.from + (leg.to - leg.from) * k;
  }

  const numbers = setInterval(() => {
    progress = currentProgress();
    const left = 1 - progress / 100;
    const minutes = Math.round(totalMin * left);
    fill("flight-time", minutes <= 0 ? "Geland" : minutes >= 60 ? `${Math.floor(minutes / 60)} u ${String(minutes % 60).padStart(2, "0")} min` : `${minutes} min`);
    fill("flight-km", `${Math.round(totalKm * left).toLocaleString("nl-NL")} km`);
  }, 160);

  // ---------- boarding ----------
  pass.addEventListener("click", async () => {
    if (started) return;
    started = true;
    pass.classList.add("is-torn");
    sfx("rip");
    buzz(15);
    liveEvent("flight", { step: "board" });
    await wait(380);
    pass.classList.add("is-gone");
    await wait(450);
    pass.hidden = true;
    sfx("cabin");
    engine = engineSound();
    run();
  });

  // tapping the window hurries the flight along
  root.addEventListener("pointerdown", (event) => {
    if (!started || event.target.closest(".pass")) return;
    if (speed > 0.35) {
      speed = 0.3;
      root.style.setProperty("--fs", String(speed));
    }
    skip?.();
  });

  async function run() {
    let flownBefore = false;
    try {
      flownBefore = localStorage.getItem(FLOWN_KEY) === "1";
      localStorage.setItem(FLOWN_KEY, "1");
    } catch {
      // fine
    }
    if (flownBefore) $("flight-hint").hidden = false;
    root.style.setProperty("--fs", String(speed));

    for (const step of STEPS) {
      const seconds = step.time * speed;
      root.classList.add(`is-${step.name}`);
      root.dataset.phase = step.name;
      flyTo(step.at, seconds);
      engineTo(step.engine, step.name === "takeoff" ? 1.4 : 1.2);
      if (step.say) speak(step.say(trip));
      if (step.name === "takeoff") {
        sfx("whoosh");
        liveEvent("flight", { step: "takeoff" });
      }
      if (step.name === "landed") {
        $("flight-hint").hidden = true;
        liveEvent("flight", { step: "landed" });
        setTimeout(() => sfx("cabin"), 600);
      }
      await pause(seconds * 1000);
      if (step.name === "landing") touchdown();
    }
    land();
  }

  function touchdown() {
    sfx("touchdown");
    buzz([30, 60, 20]);
    engineTo(0.8, 0.3); // reverse thrust
    if (!reducedMotion) {
      root.classList.remove("is-bump");
      void root.offsetWidth;
      root.classList.add("is-bump");
    }
    setTimeout(() => engineTo(0.15, 0.8), 700);
  }

  function land() {
    clearInterval(numbers);
    engine?.stop(1.2);
    liveEvent("engine", { level: 0, seconds: 1.2, stop: true });
    onLanded();
    root.classList.add("is-leaving");
    // not needed again this visit: out of the page, which keeps the live view's copies small
    setTimeout(() => root.remove(), 950);
  }

  function speak(text) {
    say.classList.remove("is-on");
    setTimeout(() => {
      line.textContent = text;
      say.classList.add("is-on");
    }, 120);
  }

  // a pause that a tap on the window can cut short
  function pause(ms) {
    return new Promise((resolve) => {
      const timer = setTimeout(done, ms);
      function done() {
        clearTimeout(timer);
        skip = null;
        resolve();
      }
      skip = done;
    });
  }
}

/** Mistletoe greets her with this (from config.flight.welcome, else "Welkom"). */
export function welcomeWord() {
  return config.flight?.welcome ?? "Welkom";
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
