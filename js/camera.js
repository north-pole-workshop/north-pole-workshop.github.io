// ==========================================================================
//  The camera: instead of opening a popup, the living room zooms in on the
//  thing she tapped (the photo frame, the snow globe, her wish list, the
//  certificate on the wall...). She zooms back out with the "Terug" chip,
//  by tapping anywhere else in the room, or with Escape.
//
//    await camera.focus(element, { onRelease })   zoom in on an element
//    camera.setChips([{ label, onClick }])          buttons under it while close
//    camera.release()                               zoom back out
//
//  The family's watch page mirrors all of it, since it's just the page moving.
// ==========================================================================

import { sfx } from "./audio.js";

const room = document.getElementById("room");
const scene = document.getElementById("scene");
const back = document.getElementById("camera-back");
const chips = document.getElementById("camera-chips");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const DURATION = 650;

let current = null;          // { target, options }
let swallowClicksUntil = 0;  // the tap that zoomed out shouldn't also press what's under it
const listeners = new Set();

export const camera = {
  /**
   * Zoom in on `target` (an element inside the room drawing). Resolves once it's there.
   * measure: a part of the target to frame (taps anywhere on the target still count as "on it").
   * alignY: where it goes on the screen, top (0) to bottom (1); lower leaves room above it.
   */
  async focus(target, { measure = null, pad = 0.08, maxScale = 5, alignY = 0.5, onRelease = null, onLayout = null } = {}) {
    const previous = current;
    current = { target, options: { measure, pad, maxScale, alignY, onRelease, onLayout } };
    if (previous && previous.target !== target) previous.options.onRelease?.({ switching: true });
    document.body.classList.add("is-focused");
    room.classList.add("is-camera");
    setChips([]);
    sfx("whoosh");
    apply();
    listeners.forEach((fn) => fn(true));
    await wait(reducedMotion ? 0 : DURATION);
    return current?.target === target;
  },

  /** Zoom back out to the whole room. */
  async release() {
    if (!current) return;
    const { options } = current;
    current = null;
    setChips([]);
    scene.style.transition = reducedMotion ? "none" : `transform ${DURATION}ms cubic-bezier(0.22, 1, 0.36, 1)`;
    scene.style.transform = "";
    document.body.classList.remove("is-focused");
    listeners.forEach((fn) => fn(false));
    options.onRelease?.({ switching: false });
    await wait(reducedMotion ? 0 : DURATION);
    if (!current) room.classList.remove("is-camera");
  },

  setChips,
  isFocused: () => Boolean(current),
  focusedOn: (target) => current?.target === target,
  /** fn(focused) runs whenever the camera zooms in or out. */
  onChange: (fn) => listeners.add(fn),
};

// ---------- Where to put the camera ----------

function apply() {
  if (!current) return;
  const { target, options } = current;

  // measure without the current zoom
  const before = scene.style.transform;
  scene.style.transition = "none";
  scene.style.transform = "";
  const s = scene.getBoundingClientRect();
  const t = (options.measure ?? target).getBoundingClientRect();
  scene.style.transform = before;
  void scene.getBoundingClientRect();

  // the part of the screen that's free: below the top bar, above the chips
  const view = room.getBoundingClientRect();
  const hud = document.querySelector(".room-hud")?.getBoundingClientRect();
  const top = Math.max(view.top, (hud?.bottom ?? 0) - 24);
  const bottom = view.bottom - 76;
  const free = { left: view.left, top, width: view.width, height: Math.max(120, bottom - top) };

  const scale = Math.max(1, Math.min(
    options.maxScale,
    (free.width * (1 - options.pad * 2)) / t.width,
    (free.height * (1 - options.pad * 2)) / t.height,
  ));
  const cx = t.left + t.width / 2 - s.left;
  const cy = t.top + t.height / 2 - s.top;
  // where its middle lands: alignY of the way down, but never past the edges of the free part
  const half = (scale * t.height) / 2;
  const middle = Math.min(Math.max(free.top + free.height * options.alignY, free.top + half), free.top + free.height - half);
  const tx = free.left + free.width / 2 - s.left - scale * cx;
  const ty = middle - s.top - scale * cy;

  scene.style.transformOrigin = "0 0";
  scene.style.transition = reducedMotion ? "none" : `transform ${DURATION}ms cubic-bezier(0.22, 1, 0.36, 1)`;
  scene.style.transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale.toFixed(3)})`;
}

// Turn the phone, resize the window: aim again
let resizeTimer = null;
addEventListener("resize", () => {
  if (!current) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    apply();
    setTimeout(() => current?.options.onLayout?.(), reducedMotion ? 0 : DURATION);
  }, 150);
});

// ---------- Buttons while zoomed in ----------

function setChips(list) {
  chips.replaceChildren(...list.map(({ label, onClick, quiet }) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = quiet ? "btn btn--quiet camera-chip" : "btn camera-chip";
    button.textContent = label;
    button.addEventListener("click", onClick);
    return button;
  }));
  chips.hidden = !list.length;
}

back.addEventListener("click", () => camera.release());

addEventListener("keydown", (event) => {
  if (event.key === "Escape" && current && !document.querySelector("dialog[open]")) camera.release();
});

// A tap in the room outside what she's looking at zooms back out
// (and doesn't also press whatever was under her finger)
document.addEventListener(
  "pointerdown",
  (event) => {
    if (!current || !room.contains(event.target)) return;
    if (current.target.contains(event.target)) return;
    event.stopPropagation();
    event.preventDefault();
    swallowClicksUntil = performance.now() + 700;
    camera.release();
  },
  { capture: true },
);

document.addEventListener(
  "click",
  (event) => {
    if (performance.now() < swallowClicksUntil && room.contains(event.target)) {
      event.stopPropagation();
      event.preventDefault();
    }
  },
  { capture: true },
);

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
