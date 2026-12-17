// ==========================================================================
//  Five gingerbread cookies ran away from the kitchen and are hiding in the
//  living room. Tapping one catches it, and off it goes to help build the
//  gingerbread village on the baking tray by the window (js/village.js): the
//  more she catches, the faster the building goes. The count shows in the
//  top bar.
// ==========================================================================

import { loadProgress, markRunaway } from "./progress.js";
import { sfx, buzz } from "./audio.js";
import { liveEvent } from "./live.js";
import { burstFrom } from "./confetti.js";

const LINES = [
  "Je hebt me te pakken! Mag ik dan een dorpje bouwen?",
  "Hihi! Oké, ik pak mijn hamer.",
  "Wacht op mij, jongens! Ik kom helpen!",
  "Oké, oké! Ik ga al bouwen.",
];

export const COOKIE_ICON = `<svg viewBox="-50 -52 100 104" aria-hidden="true"><g fill="#d9a066" stroke="#7a4318" stroke-width="7" stroke-linejoin="round"><circle cx="0" cy="-31" r="17"/><rect x="-17" y="-19" width="34" height="43" rx="13"/><rect x="-43" y="-15" width="86" height="19" rx="9.5"/><rect x="-19" y="8" width="16" height="40" rx="8" transform="rotate(14 -11 10)"/><rect x="3" y="8" width="16" height="40" rx="8" transform="rotate(-14 11 10)"/></g></svg>`;

export function setupRunaways({ scene, bubbleAt, scrollToSceneX, village = null, companion = null }) {
  const counter = document.getElementById("runaway-count");
  const ids = [...scene.querySelectorAll(".runaway")].map((el) => el.dataset.runaway);
  const total = ids.length;
  const caught = () => ids.filter((id) => loadProgress().runaways?.[id]);

  function render(bump) {
    const n = caught().length;
    counter.innerHTML = `${COOKIE_ICON}<span>${n}/${total}</span>`;
    counter.setAttribute("aria-label", `${n} van ${total} ontsnapte peperkoekmannetjes gevangen`);
    counter.title = "Ontsnapte peperkoekmannetjes gevangen";
    counter.classList.toggle("is-complete", n === total);
    if (bump) {
      counter.classList.remove("is-bumped");
      void counter.offsetWidth;
      counter.classList.add("is-bumped");
    }
  }

  // already caught on an earlier visit
  for (const id of caught()) {
    document.getElementById(`runaway-${id}`)?.remove();
    scene.querySelector(`.runaway-hit[data-runaway="${id}"]`)?.remove();
  }
  render(false);

  for (const hit of scene.querySelectorAll(".runaway-hit")) {
    const go = () => catchOne(hit.dataset.runaway);
    hit.addEventListener("click", (event) => {
      // on a small screen the circle is made fingertip-sized (js/hub.js); a tap on that extra
      // edge that lands on something else she can tap (the snow globe beside the cookie on the
      // windowsill, say) is meant for that thing, not for the cookie
      const other = tappableBeside(hit, event);
      if (!other) return go();
      event.stopPropagation();
      other.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, clientX: event.clientX, clientY: event.clientY }));
    });
    hit.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        go();
      }
    });
  }

  function catchOne(id) {
    if (loadProgress().runaways?.[id]) return;
    const cookie = document.getElementById(`runaway-${id}`);
    markRunaway(id);
    const n = caught().length;

    sfx("squeak");
    buzz(15);
    if (cookie) bubbleAt(cookie.querySelector(".runaway__body"), n === total ? "Nu zijn we er allemaal! Bouwen maar!" : LINES[(n - 1) % LINES.length]);
    cookie?.classList.add("is-caught");
    scene.querySelector(`.runaway-hit[data-runaway="${id}"]`)?.remove();
    setTimeout(() => cookie?.remove(), 900);
    render(true);
    liveEvent("runaway", { count: n, total });
    // off to the village: one more builder (js/village.js)
    setTimeout(() => village?.welcome(), 700);
    if (n === 1 && n < total) {
      // (after whatever Mistletoe is saying)
      setTimeout(() => companion?.say("Hij gaat helpen bouwen, op de bakplaat bij het raam. Hoe meer je er vangt, hoe sneller het gaat!"), 1800);
    }
    if (n === total) setTimeout(allHome, 1500);
  }

  // all five caught: over to the village, where they're all at work now
  function allHome() {
    if (!village?.el) return;
    scrollToSceneX(185, true);
    setTimeout(() => {
      sfx("fanfare");
      buzz([30, 40, 30]);
      burstFrom(village.el, 70);
      bubbleAt(village.el, village.complete() ? "Alle vijf zijn er!" : "Alle vijf aan het werk! Nu gaat het snel.");
      liveEvent("runaways-done", { total });
    }, 600);
  }

  return { total, caughtCount: () => caught().length };
}

/** Under a tap on a cookie's grown edge (not on the cookie itself): another thing she can tap, if any. */
function tappableBeside(hit, event) {
  const own = Number(hit.dataset.r); // its size in the drawing (js/hub.js keeps it when it grows it)
  const screen = hit.getScreenCTM?.();
  if (!own || !screen || !(event.clientX || event.clientY)) return null;
  const at = hit.ownerSVGElement.createSVGPoint();
  at.x = event.clientX;
  at.y = event.clientY;
  const p = at.matrixTransform(screen.inverse());
  if (Math.hypot(p.x - Number(hit.getAttribute("cx")), p.y - Number(hit.getAttribute("cy"))) <= own) return null;
  for (const el of document.elementsFromPoint(event.clientX, event.clientY)) {
    if (el.classList?.contains("runaway-hit")) continue;
    const thing = el.closest?.(".r-tappable");
    if (thing) return thing;
  }
  return null;
}
