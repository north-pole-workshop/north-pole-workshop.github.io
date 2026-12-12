// ==========================================================================
//  The gate: she can only start once the family is watching.
//
//  At the start of a visit (and on a game page she opens straight from a
//  link) a waiting screen covers everything until the family's watch page
//  is connected and showing her screen. Then it says "De familie kijkt
//  mee!" and steps aside. If it takes a while, she can type the 4-digit code
//  from the watch page, which gives her phone a private channel to exactly
//  that laptop.
//
//  Exceptions:
//    ?start in the address   play without the family watching (for testing;
//                            remembered until the browser tab closes)
//    ?live=off               this device never sends to the watch page, so
//                            there's nothing to wait for
//    after the big reveal    she can come back on her own any time
//    live.requireWatching: false in js/config.js switches the gate off.
// ==========================================================================

import { config } from "./config.js";
import { onWatchChange, setLiveCode, liveReachable, liveAllowedHere } from "./live.js";
import { sfx, buzz } from "./audio.js";
import { revealedYear } from "./progress.js";

const START_KEY = "secret-santa-start";
const PASSED_KEY = "secret-santa-gate";
const HELP_AFTER = 15000;     // the code box shows after this long
const OFFLINE_AFTER = 12000;  // nothing reachable this long: "is your internet on?"
const CODE_WAIT = 12000;      // a typed code that found nothing this long: "is the code right?"

// Read ?start straight away (before a page tidies its address bar)
const started = (() => {
  try {
    const params = new URLSearchParams(location.search);
    if (params.has("start")) {
      sessionStorage.setItem(START_KEY, "1");
      params.delete("start");
      const rest = params.toString();
      history.replaceState(history.state, "", location.pathname + (rest ? `?${rest}` : "") + location.hash);
    }
    return sessionStorage.getItem(START_KEY) === "1";
  } catch {
    return new URLSearchParams(location.search).has("start");
  }
})();

function passed() {
  try {
    return sessionStorage.getItem(PASSED_KEY) === "1";
  } catch {
    return false;
  }
}

/** Does she have to wait for the family before playing (now, on this page)? */
export function gateNeeded() {
  if (!config.live?.enabled || !config.live.room) return false;
  if (config.live.requireWatching === false) return false;
  if (!liveAllowedHere() || started || passed()) return false;
  // after the big reveal it's all hers: she can come back and look around without the family
  if (revealedYear()) return false;
  return true;
}

/**
 * Cover the page until the family watches. Resolves when she can start.
 * (The page behind it is already there; it just can't be touched.)
 */
export function showGate() {
  return new Promise((resolve) => {
    const place = config.flight?.to ? ` in ${config.flight.to}` : "";
    const layer = document.createElement("div");
    layer.className = "gate";
    layer.setAttribute("role", "dialog");
    layer.setAttribute("aria-modal", "true");
    layer.setAttribute("aria-labelledby", "gate-title");
    layer.innerHTML = `
      <div class="gate__card">
        <div class="gate__art" aria-hidden="true">
          <span class="gate__screen"><span class="gate__heart">❤</span></span>
          <span class="gate__base"></span>
          <span class="gate__wave gate__wave--1"></span>
          <span class="gate__wave gate__wave--2"></span>
          <span class="gate__wave gate__wave--3"></span>
        </div>
        <h2 class="gate__title" id="gate-title">Even wachten...</h2>
        <p class="gate__text" role="status">De familie${place} zet het scherm klaar. Zodra ze meekijken, kun je beginnen.</p>
        <p class="gate__dots" aria-hidden="true"><span></span><span></span><span></span></p>
        <div class="gate__help" hidden>
          <p class="gate__ask">Duurt het lang? Vraag de familie om de code op hun scherm:</p>
          <form class="gate__code" autocomplete="off">
            <input class="gate__input" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="····" aria-label="De code van de familie">
            <button class="btn btn--small gate__go" type="submit">Verbinden</button>
          </form>
          <p class="gate__note" aria-live="polite"></p>
        </div>
      </div>`;
    document.body.append(layer);
    // nothing behind it can be tapped (or reached with the keyboard) until it opens
    const others = [...document.body.children].filter((el) => el !== layer && !el.inert);
    others.forEach((el) => (el.inert = true));

    const $ = (sel) => layer.querySelector(sel);
    const help = $(".gate__help");
    const note = $(".gate__note");
    const input = $(".gate__input");
    const since = Date.now();
    let done = false;
    let unreachableSince = null;
    let codeAt = 0;

    const timer = setInterval(() => {
      if (done) return;
      const now = Date.now();
      if (now - since > HELP_AFTER && help.hidden) {
        help.hidden = false;
        layer.classList.add("has-help");
      }
      if (!liveReachable()) {
        unreachableSince ??= now;
        if (now - unreachableSince > OFFLINE_AFTER && !note.dataset.code) note.textContent = "Is je internet aan? Je telefoon kan de verbinding nog niet vinden.";
      } else {
        unreachableSince = null;
        if (!note.dataset.code) note.textContent = "";
      }
      // a code that hasn't found anything after a while: maybe a typo
      if (note.dataset.code && now - codeAt > CODE_WAIT && !note.dataset.doubt) {
        note.dataset.doubt = "1";
        note.textContent = `Nog niets gevonden met code ${note.dataset.code}. Klopt de code?`;
      }
    }, 1000);

    $(".gate__code").addEventListener("submit", (event) => {
      event.preventDefault();
      const code = input.value.replace(/\D/g, "").slice(0, 4);
      if (code.length !== 4) {
        note.textContent = "De code heeft vier cijfers.";
        sfx("nope");
        return;
      }
      note.dataset.code = code;
      delete note.dataset.doubt;
      codeAt = Date.now();
      note.textContent = `Verbinden met code ${code}...`;
      input.blur();
      sfx("blip");
      setLiveCode(code);
    });
    input.addEventListener("input", () => {
      input.value = input.value.replace(/\D/g, "").slice(0, 4);
    });

    onWatchChange((watching) => {
      if (!watching || done) return;
      done = true;
      clearInterval(timer);
      try {
        sessionStorage.setItem(PASSED_KEY, "1");
      } catch {
        // only this page then
      }
      layer.classList.add("is-open");
      $(".gate__title").textContent = "De familie kijkt mee!";
      $(".gate__text").textContent = "Daar gaan we!";
      help.hidden = true;
      sfx("chime");
      buzz([20, 60, 20]);
      setTimeout(() => {
        layer.classList.add("is-leaving");
        others.forEach((el) => (el.inert = false));
        resolve();
        setTimeout(() => layer.remove(), 600);
      }, 1500);
    });
  });
}
