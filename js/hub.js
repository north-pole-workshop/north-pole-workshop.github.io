// ==========================================================================
//  The hub: draws a present for each entry in config.js and handles the
//  unwrap moment when she comes back from a won game.
//
//  URL extras (handy while building):
//    ?dev       show dev tools on every page (reset, unwrap all, win now)
//    ?reset     clear all progress
//    ?live=off  stop this device sending to the watch page (?live=on undoes it)
// ==========================================================================

import { config } from "./config.js";
import {
  presentState,
  blockingPresent,
  markUnwrapped,
  isUnwrapped,
  resetProgress,
  isDevMode,
  findPresent,
} from "./progress.js";
import { burstFrom } from "./confetti.js";
import { addDevBar } from "./game-kit.js";
import { startLive, liveReady, liveEvent } from "./live.js";

// Wrapping paper and ribbon for each color name in config.js
const WRAPS = {
  cranberry: ["var(--cranberry)", "var(--gold)"],
  frost: ["var(--frost)", "var(--snow)"],
  gold: ["var(--gold)", "var(--cranberry)"],
  plum: ["var(--plum)", "var(--gold)"],
  holly: ["var(--holly)", "var(--cranberry)"],
};

const shelf = document.getElementById("shelf");
const progressText = document.getElementById("progress");
const reveal = document.getElementById("reveal");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Read URL extras, then tidy the address bar ----------

const params = new URLSearchParams(location.search);
const dev = isDevMode();
if (params.has("reset")) resetProgress();

const justUnwrapped = findPresent(params.get("unwrapped")) ? params.get("unwrapped") : null;
if (justUnwrapped) markUnwrapped(justUnwrapped);

if (location.search) history.replaceState(null, "", location.pathname);

// ---------- Text from config ----------

document.getElementById("greeting").textContent = `Ho ho ho, ${config.recipientName}!`;
document.getElementById("signoff").textContent = `Wrapped with love by ${config.fromName}`;
document.getElementById("reveal-from").textContent = `From ${config.fromName}`;

// ---------- Drawing the presents ----------

function statusText(present, state) {
  switch (state) {
    case "ready":
      return "Play to unwrap";
    case "unwrapped":
      return "Unwrapped! Read the note";
    case "locked":
      return `Unlocks after ${blockingPresent(present.id)?.title ?? "the one before"}`;
    default:
      return "Still being wrapped";
  }
}

function renderPresent(present, index) {
  const state = presentState(present.id);
  const [wrap, ribbon] = WRAPS[present.color] ?? WRAPS.cranberry;
  const status = statusText(present, state);

  const item = document.createElement("li");
  item.className = "present";
  item.dataset.state = state;
  item.dataset.id = present.id;

  const control = state === "ready" ? document.createElement("a") : document.createElement("button");
  control.className = "present__btn";
  if (state === "ready") {
    control.href = present.game;
  } else {
    control.type = "button";
    if (state !== "unwrapped") control.setAttribute("aria-disabled", "true");
  }
  control.setAttribute("aria-label", `Present ${index + 1}, ${present.title}: ${status}`);

  control.innerHTML = `
    <span class="gift" style="--wrap:${wrap};--ribbon:${ribbon}" aria-hidden="true">
      <span class="gift__box"></span>
      <span class="gift__lid"><span class="gift__bow"></span><span class="gift__knot"></span></span>
    </span>
    <span class="tag" aria-hidden="true">
      <span class="tag__title"></span>
      <span class="tag__status"></span>
    </span>
  `;
  control.querySelector(".tag__title").textContent = present.title;
  control.querySelector(".tag__status").textContent = status;

  if (state === "unwrapped") {
    control.addEventListener("click", () => openReveal(present));
  }

  item.append(control);
  return item;
}

function render() {
  shelf.replaceChildren(...config.presents.map(renderPresent));

  const total = config.presents.length;
  const done = config.presents.filter((p) => isUnwrapped(p.id)).length;
  progressText.textContent =
    done === total ? `All ${total} presents unwrapped. Merry Christmas!` : `${done} of ${total} unwrapped`;
}

// ---------- The reveal note ----------

function openReveal(present) {
  document.getElementById("reveal-heading").textContent = present.reveal?.heading ?? present.title;
  document.getElementById("reveal-message").textContent = present.reveal?.message ?? "";
  reveal.showModal();
  liveEvent("reveal", { id: present.id, title: present.title, heading: present.reveal?.heading ?? "" });
}

// Tapping outside the note closes it
reveal.addEventListener("click", (event) => {
  if (event.target === reveal) reveal.close();
});

// ---------- The unwrap moment ----------

async function playUnwrap(id) {
  const item = shelf.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const present = findPresent(id);
  if (!item || !present) return;

  // Keep the present closed for a moment while the watch page connects,
  // so the family sees it pop open too
  item.classList.add("is-waiting");
  await liveReady();
  item.classList.remove("is-waiting");
  liveEvent("unwrap", { id, title: present.title });

  if (reducedMotion) {
    openReveal(present);
    return;
  }

  item.scrollIntoView({ block: "center", behavior: "smooth" });
  item.classList.add("is-unwrapping");
  setTimeout(() => burstFrom(item.querySelector(".gift")), 520);
  setTimeout(() => {
    item.classList.remove("is-unwrapping");
    openReveal(present);
  }, 1500);
}

// ---------- Go ----------

render();
startLive({ page: "Presents", kind: "hub" });
if (justUnwrapped) playUnwrap(justUnwrapped);

if (dev) {
  addDevBar([
    { label: "Reset progress", onClick: () => { resetProgress(); render(); } },
    { label: "Unwrap all", onClick: () => { config.presents.forEach((p) => markUnwrapped(p.id)); render(); } },
    { label: "Exit dev", onClick: () => { location.search = "?dev=off"; } },
  ]);
}
