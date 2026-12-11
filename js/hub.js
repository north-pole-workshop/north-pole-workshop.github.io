// ==========================================================================
//  The hub: a living room with the presents hidden around it.
//
//  She spots a present peeking out, grabs it and pulls it free. It hops out
//  into the open with a gift tag; tapping it starts its game. Winning brings
//  her back here, where the present unwraps... and inside is only a question
//  mark and a hint. Her wish list (the list button at the top) collects the
//  hints. Once every game is played, the big question (js/question.js)
//  reveals what she really gets.
//
//  URL extras (handy while building):
//    ?dev       dev tools on every page (reset, find all, unwrap all, win now)
//    ?reset     clear all progress
//    ?door      show the front door again
//    ?live=off  stop this device sending to the watch page (?live=on undoes it)
// ==========================================================================

import { config } from "./config.js";
import {
  presentState,
  markUnwrapped,
  markFound,
  isUnwrapped,
  isFound,
  resetProgress,
  isDevMode,
  findPresent,
  introSeen,
  markIntroSeen,
  starsOf,
  secretSeen,
  revealedYear,
  resetEnding,
} from "./progress.js";
import { burstFrom } from "./confetti.js";
import { addDevBar } from "./game-kit.js";
import { startLive, liveReady, liveEvent } from "./live.js";
import { SPOTS, assignSpots, giftMarkup } from "./room.js";
import { fillPhotos } from "./photos.js";
import { setupMemories } from "./memories.js";
import { sfx, buzz, soundButton } from "./audio.js";
import { setupRoomLife } from "./room-life.js";
import { setupRunaways } from "./runaways.js";
import { setupFinale } from "./finale.js";
import { doorNeeded, showDoor } from "./door.js";
import { wireHugButtons } from "./cheers.js";
import { setupQuestion } from "./question.js";
import { setupWishlist } from "./wishlist.js";

const NS = "http://www.w3.org/2000/svg";
const PULL_MAX = 90;   // how far a present stretches while pulled (room units)
const PULL_POP = 52;   // pulled this far, it pops free
const STUCK_MAX = 12;  // a stuck present barely moves
const SCROLL_KEY = "secret-santa-room-scroll";
const SWIPED_KEY = "secret-santa-room-swiped";

const room = document.getElementById("room");
const scene = document.getElementById("scene");
const zoneLayer = document.getElementById("zone-layer");
const outLayer = document.getElementById("out-layer");
const heldLayer = document.getElementById("held-layer");
const reveal = document.getElementById("reveal");
const intro = document.getElementById("intro");
const swipeHint = document.getElementById("swipe-hint");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- URL extras, then tidy the address bar ----------

const params = new URLSearchParams(location.search);
const dev = isDevMode();
if (params.has("reset")) {
  resetProgress();
  clearRoomMemory();
}

const justUnwrapped = findPresent(params.get("unwrapped")) ? params.get("unwrapped") : null;
if (justUnwrapped) markUnwrapped(justUnwrapped);
const forceDoor = params.has("door");

if (location.search) history.replaceState(null, "", location.pathname);

// ---------- Text from config ----------

document.getElementById("greeting").textContent = `Ho ho ho, ${config.recipientName}!`;
document.getElementById("reveal-from").textContent = `Van ${config.fromName}`;
document.getElementById("intro-from").textContent = `Van ${config.fromName}`;
document.getElementById("hud-tools").append(soundButton());

// ==========================================================================
//  Presents
// ==========================================================================

const spotOf = assignSpots(config.presents);
const gifts = new Map();

function stateOf(present) {
  if (present.id === justUnwrapped) return "found"; // stays closed until the unwrap moment
  if (isUnwrapped(present.id)) return "unwrapped";
  if (isFound(present.id)) return "found";
  return presentState(present.id) === "ready" ? "hidden" : "stuck";
}

function tagStatus(gift) {
  if (gift.state === "unwrapped") return "Bekijk je hint";
  const state = presentState(gift.present.id);
  if (state === "wrapping") return "Wordt nog ingepakt";
  if (state === "locked") return "Nog niet";
  return "Tik om te spelen";
}

function stuckText(gift) {
  return presentState(gift.present.id) === "wrapping"
    ? "Wordt nog ingepakt. Probeer een andere!"
    : "Hij zit vast! Probeer eerst een ander cadeau.";
}

function describe(gift) {
  const { present, spot, state } = gift;
  if (state === "hidden") return `Er zit een cadeau verstopt ${spot.label}. Trek het eruit.`;
  if (state === "stuck") return `Een cadeau ${spot.label}. Het zit nog vast.`;
  if (state === "unwrapped") return `${present.title}, gespeeld. Bekijk je hint.`;
  return `${present.title}. ${tagStatus(gift)}.`;
}

function createGift(present, index) {
  const spotKey = spotOf.get(present.id);
  if (!spotKey) return null;
  const spot = SPOTS[spotKey];

  const el = document.createElementNS(NS, "g");
  el.setAttribute("class", "room-gift");
  el.setAttribute("tabindex", "0");
  el.setAttribute("role", "button");
  el.dataset.id = present.id;
  el.style.setProperty("--sparkle-delay", `${(index * 1.9).toFixed(1)}s`);

  const pos = document.createElementNS(NS, "g");
  pos.setAttribute("class", "room-gift__pos");
  const body = document.createElementNS(NS, "g");
  body.setAttribute("class", "room-gift__body");
  body.innerHTML = giftMarkup(present.color, spot.sparkle, spot.hide.s);
  pos.append(body);
  el.append(pos);

  // A generous invisible handle over the visible part, so it's easy to grab
  const zone = document.createElementNS(NS, "rect");
  zone.setAttribute("class", "grab-zone");
  zone.setAttribute("x", spot.zone.x);
  zone.setAttribute("y", spot.zone.y);
  zone.setAttribute("width", spot.zone.w);
  zone.setAttribute("height", spot.zone.h);
  zone.setAttribute("fill", "transparent");
  zone.setAttribute("pointer-events", "all");
  zone.dataset.id = present.id;

  el.querySelector(".g-tag__title").textContent = present.title;

  const gift = { present, spotKey, spot, el, pos, body, zone, box: body.querySelector(".g-box"), at: null, state: null };
  gifts.set(present.id, gift);
  return gift;
}

function place(gift, at) {
  gift.at = { r: 0, s: 1, ...at };
  const { x, y, r, s } = gift.at;
  gift.pos.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${r.toFixed(1)}) scale(${s.toFixed(3)})`);
}

function setState(gift, state) {
  gift.state = state;
  gift.el.dataset.state = state;
  gift.el.querySelector(".g-tag__status").textContent = tagStatus(gift);

  if (state === "hidden" || state === "stuck") {
    document.getElementById(`slot-${gift.spotKey}`).append(gift.el);
    zoneLayer.append(gift.zone);
    place(gift, gift.spot.hide);
  } else {
    gift.zone.remove();
    // keep found presents in left-to-right order
    const next = [...outLayer.children].find((other) => gifts.get(other.dataset.id).spot.out.x > gift.spot.out.x);
    outLayer.insertBefore(gift.el, next ?? null);
    place(gift, { ...gift.spot.out, r: 0, s: 1 });
    fitTag(gift);
  }

  gift.el.setAttribute("aria-label", describe(gift));
}

// Squeeze long titles (and status lines) to fit the tag
function fitTag(gift) {
  for (const line of gift.el.querySelectorAll(".g-tag__title, .g-tag__status")) {
    line.removeAttribute("textLength");
    line.removeAttribute("lengthAdjust");
    try {
      if (line.getComputedTextLength() > 132) {
        line.setAttribute("textLength", "132");
        line.setAttribute("lengthAdjust", "spacingAndGlyphs");
      }
    } catch {
      // not rendered yet
    }
  }
}

const LIST_ICON = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="2.5" fill="#f7eedf"/><path d="M8 8h8M8 12h8M8 16h5" stroke="#7e1a2b" stroke-width="2" stroke-linecap="round"/><circle cx="18.5" cy="18.5" r="4.5" fill="#e2a73a"/><path d="M17.2 17.3a1.4 1.4 0 1 1 1.9 1.3c-.5.2-.6.5-.6.9" fill="none" stroke="#2e1e12" stroke-width="1.3" stroke-linecap="round"/><circle cx="18.5" cy="21" r=".75" fill="#2e1e12"/></svg>`;

// The list button in the top bar: how many games she has played; tap for her wish list
function updateProgress() {
  const total = config.presents.length;
  const done = config.presents.filter((p) => isUnwrapped(p.id)).length;
  const pill = document.getElementById("progress");
  pill.innerHTML = `${LIST_ICON}<span>${done}/${total}</span>`;
  pill.setAttribute("aria-label", `Je verlanglijstje: ${done} van ${total} spelletjes gespeeld`);
  pill.title = "Je verlanglijstje";
  pill.classList.toggle("is-complete", done === total);
}

// ==========================================================================
//  Grabbing and pulling
// ==========================================================================

let drag = null;
let ignoreClicksUntil = 0;

function giftFromEvent(event) {
  const target = event.target.closest?.(".grab-zone, .room-gift");
  return target ? gifts.get(target.dataset.id) : null;
}

scene.addEventListener("pointerdown", (event) => {
  const gift = giftFromEvent(event);
  if (!gift || (gift.state !== "hidden" && gift.state !== "stuck")) return;
  if (event.button > 0) return;
  event.preventDefault();
  event.target.setPointerCapture?.(event.pointerId);
  drag = { gift, pointerId: event.pointerId, x0: event.clientX, y0: event.clientY, moved: 0 };
  gift.el.classList.add("is-held");
  hideBubble();
  sfx("tick");
});

scene.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const { gift } = drag;
  const scale = scene.getScreenCTM()?.a || 1;
  const dx = (event.clientX - drag.x0) / scale;
  const dy = (event.clientY - drag.y0) / scale;
  drag.moved = Math.max(drag.moved, Math.hypot(event.clientX - drag.x0, event.clientY - drag.y0));

  // It follows her finger, but with more and more resistance
  const distance = Math.hypot(dx, dy);
  const max = gift.state === "stuck" ? STUCK_MAX : PULL_MAX;
  const stretch = max * (1 - Math.exp(-distance / max));
  const k = distance ? stretch / distance : 0;
  const hide = gift.spot.hide;
  place(gift, {
    x: hide.x + dx * k,
    y: hide.y + dy * k,
    r: hide.r * (1 - stretch / max),
    s: hide.s * 1.04,
  });

  if (gift.state === "hidden" && stretch >= PULL_POP) {
    drag = null;
    gift.el.classList.remove("is-held");
    popOut(gift);
  }
});

function endDrag(event, cancelled) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const { gift, moved } = drag;
  drag = null;
  gift.el.classList.remove("is-held");
  slideBack(gift);
  if (cancelled) return;

  if (gift.state === "stuck") {
    jiggle(gift, "is-stuck");
    bubble(gift, stuckText(gift));
    sfx("stuck");
    buzz([25, 40, 25]);
  } else if (moved < 8) {
    jiggle(gift, "is-tug");
    bubble(gift, "Pak hem vast en trek hem eruit!");
    sfx("tug");
  } else {
    bubble(gift, "Nog iets verder trekken!");
    sfx("tug");
  }
}

scene.addEventListener("pointerup", (event) => endDrag(event, false));
scene.addEventListener("pointercancel", (event) => endDrag(event, true));

// Belt and braces for phones: touching a hidden present never scrolls the room
room.addEventListener(
  "touchstart",
  (event) => {
    const target = event.target.closest?.(".grab-zone, .room-gift[data-state='hidden'], .room-gift[data-state='stuck']");
    if (target) event.preventDefault();
  },
  { passive: false },
);

// Tapping a present she already found: play its game, or read its note
scene.addEventListener("click", (event) => {
  if (performance.now() < ignoreClicksUntil) return;
  const gift = giftFromEvent(event);
  if (gift) activate(gift);
});

scene.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  const gift = giftFromEvent(event);
  if (!gift) return;
  event.preventDefault();
  if (gift.state === "hidden") popOut(gift);
  else if (gift.state === "stuck") {
    jiggle(gift, "is-stuck");
    bubble(gift, stuckText(gift));
    sfx("stuck");
  } else activate(gift);
});

function activate(gift) {
  if (gift.state === "unwrapped") {
    openReveal(gift.present);
  } else if (gift.state === "found") {
    const state = presentState(gift.present.id);
    if (state === "ready") {
      sfx("whoosh");
      setTimeout(() => (location.href = new URL(gift.present.game, location.href).href), 150);
    } else {
      jiggle(gift, "is-stuck");
      bubble(gift, state === "wrapping" ? "Wordt nog ingepakt!" : "Nog niet! Eerst een ander cadeau.");
      sfx("stuck");
    }
  }
}

async function popOut(gift) {
  hideBubble();
  ignoreClicksUntil = performance.now() + 900;
  markFound(gift.present.id);
  liveEvent("found", { id: gift.present.id, title: gift.present.title, spot: gift.spot.label });

  gift.zone.remove();
  gift.el.dataset.state = "popping";
  heldLayer.append(gift.el); // in front of the furniture while it hops out
  sfx("pop");
  buzz(18);
  await animateTo(gift, { ...gift.spot.out, r: 0, s: 1 }, reducedMotion ? 0 : 760, 170);

  setState(gift, "found");
  jiggle(gift, "is-landing");
  sfx("land");
  burstFrom(gift.box, 45);
  keepInView(gift);
}

// On phones, glide the room so a present that landed near the edge is in full view
function keepInView(gift) {
  const box = gift.box.getBoundingClientRect();
  const view = room.getBoundingClientRect();
  if (box.left < view.left + 16 || box.right > view.right - 16) scrollToSceneX(gift.spot.out.x, true);
}

function slideBack(gift) {
  return animateTo(gift, gift.spot.hide, reducedMotion ? 0 : 260, 0);
}

// Move a present smoothly, optionally in a hop (arc = height in room units)
function animateTo(gift, to, duration, arc) {
  const from = { ...gift.at };
  const target = { r: 0, s: 1, ...to };
  return new Promise((resolve) => {
    if (!duration) {
      place(gift, target);
      resolve();
      return;
    }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
      const wobble = arc ? Math.sin(t * Math.PI * 2) * 12 * (1 - t) : 0;
      place(gift, {
        x: from.x + (target.x - from.x) * ease,
        y: from.y + (target.y - from.y) * ease - arc * 4 * t * (1 - t),
        r: from.r + (target.r - from.r) * ease + wobble,
        s: from.s + (target.s - from.s) * ease,
      });
      if (t < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

function jiggle(gift, className) {
  gift.el.classList.remove(className);
  void gift.el.getBoundingClientRect(); // restart the animation
  gift.el.classList.add(className);
  setTimeout(() => gift.el.classList.remove(className), 520);
}

// ---------- Speech bubble next to a present ----------

let bubbleEl = null;
let bubbleTimer = null;

function bubble(gift, text) {
  const anchor = gift.state === "hidden" || gift.state === "stuck" ? gift.zone : gift.box;
  bubbleAt(anchor, text);
}

/** A speech bubble above any element in the room. */
function bubbleAt(anchor, text) {
  hideBubble();
  const box = anchor.getBoundingClientRect();
  const roomBox = room.getBoundingClientRect();
  const x = box.left - roomBox.left + room.scrollLeft + box.width / 2;
  const el = document.createElement("div");
  el.className = "room-bubble";
  el.setAttribute("role", "status");
  el.textContent = text;
  el.style.left = `${Math.min(Math.max(x, room.scrollLeft + 120), room.scrollLeft + room.clientWidth - 120)}px`;
  el.style.top = `${Math.max(box.top - roomBox.top, 110)}px`;
  room.append(el);
  bubbleEl = el;
  bubbleTimer = setTimeout(hideBubble, 2800);
}

function hideBubble() {
  clearTimeout(bubbleTimer);
  if (!bubbleEl) return;
  const el = bubbleEl;
  bubbleEl = null;
  el.classList.add("is-leaving");
  setTimeout(() => el.remove(), 260);
}

// ==========================================================================
//  Looking around (phones): scroll position and the swipe hint
// ==========================================================================

const canPan = () => room.scrollWidth > room.clientWidth + 4;

function scrollToSceneX(x, smooth) {
  const matrix = scene.getScreenCTM();
  if (!matrix || !canPan()) return;
  const left = matrix.a * x + matrix.e - room.getBoundingClientRect().left + room.scrollLeft;
  room.scrollTo({ left: left - room.clientWidth / 2, behavior: smooth && !reducedMotion ? "smooth" : "auto" });
}

function restoreScroll() {
  if (!canPan()) return;
  let ratio = null;
  try {
    ratio = JSON.parse(sessionStorage.getItem(SCROLL_KEY));
  } catch {
    ratio = null;
  }
  if (typeof ratio === "number") room.scrollLeft = ratio * (room.scrollWidth - room.clientWidth);
  else scrollToSceneX(800, false);
}

let scrollStart = null;
let scrollFrame = 0;
room.addEventListener(
  "scroll",
  () => {
    if (scrollFrame) return;
    scrollFrame = requestAnimationFrame(() => {
      scrollFrame = 0;
      const range = room.scrollWidth - room.clientWidth;
      try {
        if (range > 0) sessionStorage.setItem(SCROLL_KEY, String(room.scrollLeft / range));
      } catch {
        // fine
      }
      scrollStart ??= room.scrollLeft;
      if (Math.abs(room.scrollLeft - scrollStart) > 30) hideSwipeHint(true);
    });
  },
  { passive: true },
);

function showSwipeHint() {
  let swiped = false;
  try {
    swiped = sessionStorage.getItem(SWIPED_KEY) === "1";
  } catch {
    swiped = false;
  }
  if (canPan() && !swiped) {
    scrollStart = room.scrollLeft;
    swipeHint.classList.remove("is-hidden");
  }
}

function hideSwipeHint(remember) {
  swipeHint.classList.add("is-hidden");
  if (remember) {
    try {
      sessionStorage.setItem(SWIPED_KEY, "1");
    } catch {
      // fine
    }
  }
}

function clearRoomMemory() {
  try {
    sessionStorage.removeItem(SCROLL_KEY);
    sessionStorage.removeItem(SWIPED_KEY);
  } catch {
    // fine
  }
}

// ==========================================================================
//  Notes: the intro and the reveal
// ==========================================================================

// After a game: not the real present, but a hint about the thing on her list
function openReveal(present) {
  document.getElementById("reveal-heading").textContent = present.hint?.heading ?? "Hmm... wat zou het zijn?";
  document.getElementById("reveal-message").textContent = present.hint?.message ?? "";
  document.getElementById("reveal-wish").hidden = !present.wish;
  document.getElementById("reveal-wish-text").textContent = present.wish ?? "";

  // her best score, and a way to go for three stars
  const best = starsOf(present.id);
  const stars = document.getElementById("reveal-stars");
  stars.hidden = !best;
  stars.innerHTML = best ? `Je beste score: <span>${"★".repeat(best)}${"☆".repeat(3 - best)}</span>` : "";
  const replay = document.getElementById("reveal-replay");
  replay.hidden = !present.game;
  if (present.game) replay.href = new URL(present.game, location.href).href;
  replay.textContent = best && best < 3 ? "Ga voor drie sterren" : "Nog een keer spelen";

  reveal.showModal();
  sfx("paper");
  liveEvent("hint", { id: present.id, title: present.title, wish: present.wish ?? "", heading: present.hint?.heading ?? "" });
}

for (const dialog of [reveal, intro]) {
  // Tapping outside a note closes it
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
}

intro.addEventListener("close", () => {
  markIntroSeen();
  showSwipeHint();
});

const allPlayed = () => config.presents.every((p) => isUnwrapped(p.id));

// After a hint: the big question once every game is played, otherwise point at her wish list
reveal.addEventListener("close", () => {
  if (revealedYear()) return;
  if (allPlayed()) setTimeout(() => question.start(), reducedMotion ? 0 : 700);
  else listTip();
});

// ---------- "Je hint staat op je verlanglijstje!" under the list button (once a visit) ----------

const TIP_KEY = "secret-santa-list-tip";

function listTip() {
  try {
    if (sessionStorage.getItem(TIP_KEY)) return;
    sessionStorage.setItem(TIP_KEY, "1");
  } catch {
    // show it anyway
  }
  const pill = document.getElementById("progress");
  pill.classList.remove("is-bumped");
  void pill.offsetWidth;
  pill.classList.add("is-bumped");
  sfx("blip");

  const box = pill.getBoundingClientRect();
  const centre = box.left + box.width / 2;
  const x = Math.min(Math.max(centre, 130), innerWidth - 130);
  const tip = document.createElement("p");
  tip.className = "hud-tip";
  tip.setAttribute("role", "status");
  tip.textContent = "Je hint staat op je verlanglijstje!";
  tip.style.left = `${x}px`;
  tip.style.top = `${box.bottom + 12}px`;
  tip.style.setProperty("--arrow", `${centre - x}px`);
  document.body.append(tip);
  setTimeout(() => tip.classList.add("is-leaving"), 3800);
  setTimeout(() => tip.remove(), 4300);
}

// ==========================================================================
//  The unwrap moment, back from a won game
// ==========================================================================

async function playUnwrap(id) {
  const gift = gifts.get(id);
  if (!gift) return;

  scrollToSceneX(gift.spot.out.x, true);
  // Give the watch page a moment to connect, so the family sees it open
  await liveReady();
  await new Promise((resolve) => setTimeout(resolve, reducedMotion ? 0 : 350));

  liveEvent("unwrap", { id, title: gift.present.title, wish: gift.present.wish ?? "" });
  setState(gift, "unwrapped");
  updateProgress();

  if (reducedMotion) {
    openReveal(gift.present);
    return;
  }
  gift.el.classList.add("is-unwrapping");
  sfx("rip");
  buzz([20, 30, 20]);
  setTimeout(() => {
    burstFrom(gift.box);
    sfx("chime");
  }, 520);
  // inside: not the present, just a question mark...
  setTimeout(() => sfx("wonder"), 900);
  setTimeout(() => {
    gift.el.classList.remove("is-unwrapping");
    openReveal(gift.present);
  }, 1900);
}

// The end: the celebration once the big present is open, then the secret behind the frame
async function celebrate() {
  await finale.maybeCelebrate();
  if (memories.hasSecret() && !secretSeen()) setTimeout(() => memories.nudgeSecret(), 4500);
}

// ==========================================================================
//  Go
// ==========================================================================

config.presents.forEach((present, index) => {
  const gift = createGift(present, index);
  if (gift) setState(gift, stateOf(present));
});
document.fonts?.ready.then(() => gifts.forEach((gift) => gift.state && gift.state !== "hidden" && fitTag(gift)));

updateProgress();
fillPhotos(scene);
const roomLife = setupRoomLife({ scene, bubbleAt });
const runaways = setupRunaways({ scene, bubbleAt, scrollToSceneX });
const finale = setupFinale({ scene, bubbleAt, scrollToSceneX, roomLife, runawayTotal: runaways.total });
const memories = setupMemories({ bubbleAt, scrollToSceneX });
const question = setupQuestion({ onDone: celebrate });
const wishlist = setupWishlist({
  onBigQuestion: () => question.start(),
  onRevealAgain: () => question.showAgain(),
});
document.getElementById("progress").addEventListener("click", () => wishlist.open());
wireHugButtons(document);
restoreScroll();
startLive({ page: "de woonkamer", kind: "hub" });

const anyProgress = config.presents.some((p) => isFound(p.id) || isUnwrapped(p.id));

function settleIn() {
  if (!introSeen() && !anyProgress) {
    intro.showModal();
    sfx("paper");
    return;
  }
  showSwipeHint();
  // every game played: carry on with the ending, wherever she was
  if (allPlayed()) {
    if (!revealedYear()) setTimeout(() => question.start(), 900);
    else if (!finale.hasHappened()) setTimeout(() => celebrate(), 900);
    else if (memories.hasSecret() && !secretSeen()) setTimeout(() => memories.nudgeSecret(), 900);
  }
}

if (justUnwrapped) {
  playUnwrap(justUnwrapped);
} else if (doorNeeded({ force: forceDoor })) {
  showDoor(settleIn);
} else {
  settleIn();
}

if (dev) {
  addDevBar([
    {
      label: "Opnieuw beginnen",
      onClick: () => {
        resetProgress();
        clearRoomMemory();
        location.reload();
      },
    },
    {
      label: "Alles vinden",
      onClick: () => {
        config.presents.forEach((p) => markFound(p.id));
        location.reload();
      },
    },
    {
      label: "Alles uitpakken",
      onClick: () => {
        config.presents.forEach((p) => markUnwrapped(p.id));
        location.reload();
      },
    },
    {
      label: "Finale",
      onClick: () => {
        // every game played, and the ending from the start: the big question
        config.presents.forEach((p) => markUnwrapped(p.id));
        resetEnding();
        location.reload();
      },
    },
    { label: "Dev-modus uit", onClick: () => { location.search = "?dev=off"; } },
  ]);
}
