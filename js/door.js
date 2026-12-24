// ==========================================================================
//  The front door. At the start of each visit she arrives outside the house,
//  knocks, and the door swings open into the living room. Her first tap
//  also switches the sound on (browsers need a tap before playing sound).
//
//  Not shown when she comes back from a game, or when she opens the link
//  again halfway through the evening (js/hub.js). Add ?door to the address
//  to see it again while testing.
// ==========================================================================

import { config } from "./config.js";
import { sfx, buzz, holdMusic } from "./audio.js";
import { liveEvent, setLivePage } from "./live.js";

const ENTERED_KEY = "secret-santa-entered";

export function doorNeeded({ force = false, returning = false } = {}) {
  if (force) return true;
  if (returning) {
    markEntered(); // (and she stays inside when she comes back from a game or her book)
    return false;
  }
  try {
    return sessionStorage.getItem(ENTERED_KEY) !== "1";
  } catch {
    return true;
  }
}

function markEntered() {
  try {
    sessionStorage.setItem(ENTERED_KEY, "1");
  } catch {
    // fine
  }
}

export function showDoor(onEntered) {
  const $ = (id) => document.getElementById(id);
  const screen = $("door-screen");
  const hit = $("door-hit");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let busy = false;

  // Fill a tall phone screen; show the whole scene on wide screens
  const sceneSvg = screen.querySelector(".door-scene");
  const fit = () => sceneSvg.setAttribute("preserveAspectRatio", innerWidth > innerHeight * 0.85 ? "xMidYMid meet" : "xMidYMid slice");
  fit();
  addEventListener("resize", fit);

  $("door-name").textContent = `${config.recipientName}!`;
  $("door-mat-text").textContent = `Welkom, ${config.recipientName}`;
  screen.hidden = false;
  document.fonts?.ready.then(() => {
    squeeze($("door-hello"), 440);
    squeeze($("door-name"), 420);
    squeeze($("door-mat-text"), 196);
  });
  // keyboard users can press Enter; on a phone this would only draw a focus ring
  if (matchMedia("(pointer: fine)").matches) hit.focus({ preventScroll: true });
  setLivePage({ kind: "door" });
  liveEvent("door", { step: "outside" });

  hit.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    screen.classList.add("is-knocking");
    sfx("knock");
    buzz([20, 220, 20]);
    liveEvent("door", { step: "knock" });
    await wait(reducedMotion ? 300 : 950);
    await open();
  });

  async function open() {
    const panel = $("door-panel");
    holdMusic(false); // after the flight: the music box starts as the door opens
    if (!reducedMotion) {
      // a real 3D door, laid exactly over the drawn one
      const box = panel.getBoundingClientRect();
      const bb = panel.getBBox();
      const flap = document.createElement("div");
      flap.className = "door-flap";
      Object.assign(flap.style, {
        left: `${box.left}px`,
        top: `${box.top}px`,
        width: `${box.width}px`,
        height: `${box.height}px`,
      });
      flap.innerHTML = `<svg viewBox="${bb.x} ${bb.y} ${bb.width} ${bb.height}" preserveAspectRatio="none" width="100%" height="100%" aria-hidden="true">${panel.innerHTML}</svg>`;
      screen.append(flap);
      screen.classList.add("is-opening");
      void flap.offsetWidth;
      flap.classList.add("is-open");
    }
    sfx("door");
    await wait(reducedMotion ? 100 : 1000);

    // walk in
    const doorway = $("door-inside").getBoundingClientRect();
    screen.style.setProperty("--ox", `${doorway.left + doorway.width / 2}px`);
    screen.style.setProperty("--oy", `${doorway.top + doorway.height / 2}px`);
    // the living room comes out from behind the door (js/hub.js kept it hidden)
    document.body.classList.remove("is-outdoors");
    screen.classList.add("is-entering");
    markEntered();
    setLivePage({ kind: "hub" });
    liveEvent("door", { step: "inside" });
    await wait(reducedMotion ? 300 : 1150);
    removeEventListener("resize", fit);
    // not needed again this visit: out of the page, which keeps the live view's copies small
    screen.remove();
    onEntered();
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function squeeze(text, max) {
  text.removeAttribute("textLength");
  try {
    if (text.getComputedTextLength() > max) {
      text.setAttribute("textLength", String(max));
      text.setAttribute("lengthAdjust", "spacingAndGlyphs");
    }
  } catch {
    // not rendered
  }
}
