// ==========================================================================
//  Five gingerbread cookies ran away from the kitchen and are hiding in the
//  living room. Tapping one catches it; once all five are caught they line
//  up on the mantel. The count shows in the top bar.
// ==========================================================================

import { loadProgress, markRunaway } from "./progress.js";
import { sfx, buzz } from "./audio.js";
import { liveEvent } from "./live.js";
import { burstFrom } from "./confetti.js";

const LINES = [
  "Je hebt me te pakken!",
  "Hihi! Oké, oké!",
  "Ren maar, ren maar, zo hard als je... oh.",
  "Terug naar de koektrommel!",
];

export const COOKIE_ICON = `<svg viewBox="-50 -52 100 104" aria-hidden="true"><g fill="#d9a066" stroke="#7a4318" stroke-width="7" stroke-linejoin="round"><circle cx="0" cy="-31" r="17"/><rect x="-17" y="-19" width="34" height="43" rx="13"/><rect x="-43" y="-15" width="86" height="19" rx="9.5"/><rect x="-19" y="8" width="16" height="40" rx="8" transform="rotate(14 -11 10)"/><rect x="3" y="8" width="16" height="40" rx="8" transform="rotate(-14 11 10)"/></g></svg>`;

export function setupRunaways({ scene, bubbleAt, scrollToSceneX }) {
  const counter = document.getElementById("runaway-count");
  const lineup = document.getElementById("cookie-lineup");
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
  if (total && caught().length === total) scene.classList.add("is-lineup");
  render(false);

  for (const hit of scene.querySelectorAll(".runaway-hit")) {
    const go = () => catchOne(hit.dataset.runaway);
    hit.addEventListener("click", go);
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
    if (cookie) bubbleAt(cookie.querySelector(".runaway__body"), n === total ? "Nu heb je ons allemaal!" : LINES[(n - 1) % LINES.length]);
    cookie?.classList.add("is-caught");
    scene.querySelector(`.runaway-hit[data-runaway="${id}"]`)?.remove();
    setTimeout(() => cookie?.remove(), 900);
    render(true);
    liveEvent("runaway", { count: n, total });
    if (n === total) setTimeout(allHome, 1500);
  }

  function allHome() {
    scrollToSceneX(1330, true);
    setTimeout(() => {
      scene.classList.add("is-lineup", "is-lineup-new");
      sfx("fanfare");
      buzz([30, 40, 30]);
      burstFrom(lineup, 80);
      bubbleAt(lineup, "Alle vijf staan weer veilig op de schoorsteenmantel!");
      liveEvent("runaways-done", { total });
    }, 500);
  }

  return { total, caughtCount: () => caught().length };
}
