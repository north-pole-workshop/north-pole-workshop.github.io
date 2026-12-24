// ==========================================================================
//  The hub: a living room with the presents hidden around it.
//
//  She spots a present peeking out, grabs it and pulls it free. It hops out
//  into the open with a gift tag; tapping it opens its game (the screen gets
//  wrapped in that present's paper on the way). Winning brings her back
//  here, where the present unwraps... and inside is only a question mark: a
//  hint card grows out of it, then flies to the wish list taped on the wall
//  and writes itself there. After her first two games she gets her first
//  real present, and there's a pause while everyone at home opens theirs
//  (js/first-gift.js). Once every game is played, the big question
//  (js/question.js) reveals what else she really gets.
//
//  No popups to close: Mistletoe the cat says what's what in little speech
//  bubbles (js/companion.js), and tapping things in the room makes the camera
//  zoom in on them (js/camera.js).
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
  secretSeen,
  revealedYear,
  loadProgress,
  resetEnding,
  firstGift,
  firstGiftAfter,
  devToFirstGift,
  devPastFirstGift,
  HUB_URL,
} from "./progress.js";
import { burstFrom } from "./confetti.js";
import { addDevBar } from "./game-kit.js";
import { startLive, liveReady, liveEvent } from "./live.js";
import { SPOTS, assignSpots, giftMarkup } from "./room.js";
import { fillPhotos } from "./photos.js";
import { setupMemories } from "./memories.js";
import { sfx, sfxAt, buzz, soundButton } from "./audio.js";
import { setupRoomLife } from "./room-life.js";
import "./beat.js";
import { setupLights } from "./lights.js";
import { setupRoomGrows } from "./room-grows.js";
import { setupVillage } from "./village.js";
import { setupRunaways } from "./runaways.js";
import { setupFinale } from "./finale.js";
import { doorNeeded, showDoor } from "./door.js";
import { flightWanted, showFlight, welcomeWord } from "./flight.js";
import { gateNeeded, showGate } from "./gate.js";
import { wireHugButtons } from "./cheers.js";
import { setupQuestion } from "./question.js";
import { setupWishlist } from "./wishlist.js";
import { setupCompanion } from "./companion.js";
import { setupHints } from "./hints.js";
import { camera } from "./camera.js";
import { leaveTo } from "./transition.js";
import { warmUp } from "./warmup.js";
import { setupStorybook } from "./storybook.js";

const NS = "http://www.w3.org/2000/svg";
const PULL_MAX = 90;   // how far a present stretches while pulled (room units)
const PULL_POP = 52;   // pulled this far, it pops free
const STUCK_MAX = 12;  // a stuck present barely moves
const SCROLL_KEY = "secret-santa-room-scroll";
const SWIPED_KEY = "secret-santa-room-swiped";

const room = document.getElementById("room");
const scene = document.getElementById("scene"); // the whole room, in layers (index.html)
const drawing = document.getElementById("scene-top"); // one of its drawings: they all have the same units
const zoneLayer = document.getElementById("zone-layer");
const outLayer = document.getElementById("out-layer");
const heldLayer = document.getElementById("held-layer");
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

document.getElementById("greeting").textContent = `Ho\u00a0ho\u00a0ho, ${config.recipientName}!`; // wraps before her name, if at all
document.getElementById("hud-tools").append(soundButton());

// ==========================================================================
//  Presents
// ==========================================================================

const spotOf = assignSpots(config.presents);
const gifts = new Map();

function stateOf(present) {
  if (present.id === justUnwrapped) return "found"; // stays closed until the unwrap moment
  if (isUnwrapped(present.id)) return "unwrapped";
  const state = presentState(present.id);
  if (state === "away") return "away"; // not in the room yet: it turns up after the break
  if (isFound(present.id)) return "found";
  return state === "ready" ? "hidden" : "stuck";
}

function tagStatus(gift) {
  if (gift.state === "unwrapped") return "Tik voor je hint";
  const state = presentState(gift.present.id);
  if (state === "wrapping") return "Wordt nog ingepakt";
  if (state === "locked" || state === "later") return "Nog niet";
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

  if (state === "away") {
    // not in the room at all until the break is over (js/progress.js, beforeBreak)
    gift.el.remove();
    gift.zone.remove();
    return;
  }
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

// The list button in the top bar: how many games she has played; tap to read her wish list on the wall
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
  if (opening) return; // her present is waiting to be opened: a tap opens it (click, below)
  const gift = giftFromEvent(event);
  if (!gift || (gift.state !== "hidden" && gift.state !== "stuck")) return;
  if (event.button > 0) return;
  event.preventDefault();
  event.target.setPointerCapture?.(event.pointerId);
  drag = { gift, pointerId: event.pointerId, x0: event.clientX, y0: event.clientY, moved: 0 };
  gift.el.classList.add("is-held");
  hideBubble();
  sfxAt(gift.el, "tick");
});

scene.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const { gift } = drag;
  const scale = drawing.getScreenCTM()?.a || 1;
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
    sfxAt(gift.el, "stuck");
    buzz([25, 40, 25]);
  } else if (moved < 8) {
    jiggle(gift, "is-tug");
    bubble(gift, "Pak hem vast en trek hem eruit!");
    sfxAt(gift.el, "tug");
  } else {
    bubble(gift, "Nog iets verder trekken!");
    sfxAt(gift.el, "tug");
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
  if (opening) {
    opening.open(); // back from a game: any tap in the room opens her present
    return;
  }
  if (performance.now() < ignoreClicksUntil) return;
  const gift = giftFromEvent(event);
  if (gift) activate(gift);
});

scene.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  if (opening) {
    event.preventDefault();
    opening.open();
    return;
  }
  const gift = giftFromEvent(event);
  if (!gift) return;
  event.preventDefault();
  if (gift.state === "hidden") popOut(gift);
  else if (gift.state === "stuck") {
    jiggle(gift, "is-stuck");
    bubble(gift, stuckText(gift));
    sfxAt(gift.el, "stuck");
  } else activate(gift);
});

function activate(gift) {
  if (gift.state === "unwrapped") {
    hints.show(gift);
  } else if (gift.state === "found") {
    const state = presentState(gift.present.id);
    if (state === "ready") {
      play(gift);
    } else {
      jiggle(gift, "is-stuck");
      bubble(gift, state === "wrapping" ? "Wordt nog ingepakt!" : "Nog niet! Eerst een ander cadeau.");
      sfxAt(gift.el, "stuck");
    }
  }
}

// Off to its game, wrapped in this present's paper
function play(gift) {
  if (!gift.present.game) return;
  hints.hide();
  companion.hush();
  leaveTo(new URL(gift.present.game, location.href).href, { color: gift.present.color, from: gift.box, to: gift.present.title });
}

async function popOut(gift) {
  hideBubble();
  ignoreClicksUntil = performance.now() + 900;
  markFound(gift.present.id);
  liveEvent("found", { id: gift.present.id, title: gift.present.title, spot: gift.spot.label });
  warmUp(gift.present.game, { delay: 1500 }); // she'll probably tap it next: get its game ready

  gift.zone.remove();
  gift.el.dataset.state = "popping";
  heldLayer.append(gift.el); // in front of the furniture while it hops out
  sfxAt(gift.el, "pop");
  buzz(18);
  await animateTo(gift, { ...gift.spot.out, r: 0, s: 1 }, reducedMotion ? 0 : 760, 170);

  setState(gift, "found");
  jiggle(gift, "is-landing");
  sfxAt(gift.el, "land");
  burstFrom(gift.box, 45);
  keepInView(gift);
  markIntroSeen();
  setTimeout(() => grows.found(gift.present.id, gift.spot.out), reducedMotion ? 0 : 450); // something for the tree
  if (!told.has("found") && !config.presents.some((p) => p.id !== gift.present.id && (isFound(p.id) || isUnwrapped(p.id)))) {
    told.add("found");
    companion.say([
      { text: "Je hebt er een! Tik erop om het spelletje te spelen.", mood: "happy" },
      "O, en kijk eens in de kerstboom: voor elk cadeau dat je vindt, hangt er iets nieuws in!",
    ], { interrupt: true });
  }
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

/**
 * A speech bubble above any element in the room, its tail pointing right at it.
 * Something with a face (Mistletoe) speaks from its head: mark that part with
 * data-bubble-anchor. Near the edge of the screen the bubble moves inwards to
 * stay readable, and its tail moves the other way, so it still points at the
 * speaker.
 */
function bubbleAt(anchor, text) {
  hideBubble();
  const target = anchor.querySelector?.("[data-bubble-anchor]") ?? anchor;
  const box = target.getBoundingClientRect();
  const roomBox = room.getBoundingClientRect();
  const x = box.left - roomBox.left + room.scrollLeft + box.width / 2;
  const el = document.createElement("div");
  el.className = "room-bubble";
  el.setAttribute("role", "status");
  el.textContent = text;
  el.style.top = `${Math.max(box.top - roomBox.top, 110)}px`;
  room.append(el);
  const half = el.offsetWidth / 2;
  const margin = 8;
  const left = Math.min(Math.max(x, room.scrollLeft + half + margin), room.scrollLeft + room.clientWidth - half - margin);
  const reach = Math.max(0, half - 18); // the tail stays clear of the rounded corners
  el.style.left = `${left.toFixed(1)}px`;
  el.style.setProperty("--tail-dx", `${Math.max(-reach, Math.min(reach, x - left)).toFixed(1)}px`);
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
  if (camera.isFocused()) return; // never slide the room away from under a close look at something
  const matrix = drawing.getScreenCTM();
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
    placeSwipeHint();
    swipeHint.classList.remove("is-hidden");
    // it's a nudge, not a sign: it goes after a while even if she doesn't swipe
    clearTimeout(swipeHintTimer);
    swipeHintTimer = setTimeout(() => hideSwipeHint(false), 8000);
  }
}

// Fingers are bigger than some things in the room when the room is small on screen
// (a phone held sideways): the small ones get an invisible margin, so they're as easy
// to hit as a button (44 px). Measured again when the screen turns.
let padTimer = null;
function padTapTargets() {
  const MIN = 44;
  for (const el of scene.querySelectorAll("g.r-tappable")) {
    el.querySelector(":scope > .r-hit")?.remove();
    let box;
    let scale;
    try {
      box = el.getBBox();
      scale = el.getScreenCTM()?.a;
    } catch {
      continue;
    }
    if (!box.width || !scale) continue;
    const want = MIN / scale; // in the element's own units
    const extraW = Math.max(0, want - box.width) / 2;
    const extraH = Math.max(0, want - box.height) / 2;
    if (extraW < 0.5 && extraH < 0.5) continue;
    const hit = document.createElementNS(NS, "rect");
    hit.setAttribute("class", "r-hit");
    hit.setAttribute("x", (box.x - extraW).toFixed(1));
    hit.setAttribute("y", (box.y - extraH).toFixed(1));
    hit.setAttribute("width", (box.width + 2 * extraW).toFixed(1));
    hit.setAttribute("height", (box.height + 2 * extraH).toFixed(1));
    hit.setAttribute("fill", "transparent");
    hit.setAttribute("pointer-events", "all");
    el.prepend(hit);
  }
  // the runaway cookies' hit circles, and the hidden presents' handles
  for (const hit of scene.querySelectorAll(".runaway-hit")) {
    const scale = hit.getScreenCTM?.()?.a;
    hit.dataset.r ??= hit.getAttribute("r");
    if (scale) hit.setAttribute("r", Math.max(Number(hit.dataset.r), MIN / 2 / scale).toFixed(1));
  }
  for (const gift of gifts.values()) {
    const scale = gift.zone.getScreenCTM?.()?.a;
    if (!scale) continue;
    const { x, y, w, h } = gift.spot.zone;
    const extraW = Math.max(0, MIN / scale - w) / 2;
    const extraH = Math.max(0, MIN / scale - h) / 2;
    gift.zone.setAttribute("x", (x - extraW).toFixed(1));
    gift.zone.setAttribute("y", (y - extraH).toFixed(1));
    gift.zone.setAttribute("width", (w + 2 * extraW).toFixed(1));
    gift.zone.setAttribute("height", (h + 2 * extraH).toFixed(1));
  }
}

// Never on top of a present (one on the floor, or one peeking out of its hiding spot):
// then it sits just above it
let swipeHintTimer = null;
function placeSwipeHint() {
  swipeHint.style.bottom = "";
  const hint = swipeHint.getBoundingClientRect();
  const boxes = [...gifts.values()]
    .map((gift) => (gift.zone.isConnected ? gift.zone : gift.el).getBoundingClientRect())
    .filter((r) => r.width && r.right > hint.left - 8 && r.left < hint.right + 8 && r.bottom > hint.top - 8 && r.top < hint.bottom + 8);
  if (!boxes.length) return;
  const top = Math.min(...boxes.map((r) => r.top));
  swipeHint.style.bottom = `${Math.round(innerHeight - top + 10)}px`;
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
//  Mistletoe: the welcome, and a nudge now and then
// ==========================================================================

const told = new Set(); // things Mistletoe already said this visit
const allPlayed = () => config.presents.every((p) => isUnwrapped(p.id));

// The very first visit: Mistletoe says hello instead of a note to close
async function welcome() {
  const name = config.recipientName;
  const cat = config.catName ?? "Mistletoe";
  await companion.say([
    { text: `Mrrrauw! ${welcomeWord()}, ${name}! Ik ben ${cat}.`, mood: "happy" },
    "Je Secret Santa heeft cadeaus verstopt, hier in de kamer.",
    "In elk cadeau zit een spelletje over iets van je verlanglijstje.",
    { text: firstGiftAfter() ? "Maar wat je écht krijgt... dat blijft nog even een geheim!" : "Maar wat je écht krijgt... dat blijft een geheim tot het eind!", hold: 400 },
  ]);
  const first = [...gifts.values()].find((g) => g.state === "hidden");
  if (first && !anyFoundNow()) {
    pointAt(first);
    await companion.say(`Zie je daar iets glinsteren, ${first.spot.label}? Trek het eruit!`);
  }
  markIntroSeen();
  showSwipeHint();
  if (runaways.total && runaways.caughtCount() < runaways.total) {
    await wait(1500);
    companion.say([
      `P.S. Er zijn ook ${runaways.total} peperkoekmannetjes uit de keuken ontsnapt. Kun jij ze vangen?`,
      "Elk mannetje dat je vangt, helpt een peperkoekdorp bouwen. Op de bakplaat bij het raam!",
    ]);
  }
}

const anyFoundNow = () => config.presents.some((p) => isFound(p.id) || isUnwrapped(p.id));

// Glide the room to a present and make it sparkle for a while
function pointAt(gift) {
  scrollToSceneX(gift.state === "hidden" || gift.state === "stuck" ? gift.spot.hide.x : gift.spot.out.x, true);
  gift.el.classList.add("is-hinted");
  setTimeout(() => gift.el.classList.remove("is-hinted"), 7000);
}

// ---------- A nudge when she's been looking around for a while ----------

const IDLE_AFTER = 45 * 1000;
let idleTimer = null;
let nudges = 0;

function resetIdle() {
  clearTimeout(idleTimer);
  if (nudges >= 3) return;
  idleTimer = setTimeout(nudge, nudges ? IDLE_AFTER + 15 * 1000 : IDLE_AFTER);
}

function nudge() {
  const busy = camera.isFocused() || hints.isShowing() || companion.isTalking() || document.querySelector("dialog[open]")
    || document.getElementById("door-screen")?.hidden === false || drag || opening;
  if (busy) {
    resetIdle();
    return;
  }
  const all = [...gifts.values()];
  const hidden = all.filter((g) => g.state === "hidden");
  const waiting = all.filter((g) => g.state === "found" && presentState(g.present.id) === "ready");
  const lines = [];
  let target = null;
  if (waiting.length) {
    target = waiting[0];
    lines.push(`Daar ligt nog een cadeau op je te wachten: ${target.present.title}!`);
  } else if (hidden.length) {
    target = hidden[nudges % hidden.length];
    lines.push([`Psst... kijk eens ${target.spot.label}!`, `Volgens mij glinstert er iets ${target.spot.label}...`, `Hmm, wat zit er ${target.spot.label}?`][nudges % 3]);
  } else if (allPlayed() && revealedYear() && runaways.total && runaways.caughtCount() < runaways.total) {
    const left = runaways.total - runaways.caughtCount();
    lines.push(left === 1 ? "Er loopt nog één peperkoekmannetje rond... zie jij hem?" : `Er lopen nog ${left} peperkoekmannetjes rond...`);
  }
  if (!lines.length) return;
  nudges += 1;
  if (target) pointAt(target);
  companion.say(lines);
  resetIdle();
}

for (const type of ["pointerdown", "keydown", "wheel"]) addEventListener(type, resetIdle, { passive: true });
room.addEventListener("scroll", resetIdle, { passive: true });

// ==========================================================================
//  The unwrap moment, back from a won game
// ==========================================================================

// Her present waits for her: it rattles, its tag says "Tik om open te maken",
// and Mistletoe tells her. Any tap in the room opens it.
let opening = null; // { gift, open } while it waits

function tapToOpen(gift) {
  return new Promise((resolve) => {
    let nudge = null;
    const open = () => {
      if (opening?.gift !== gift) return;
      opening = null;
      clearTimeout(nudge);
      companion.hush(); // (her "tap it" bubble goes)
      gift.el.classList.remove("is-ready-to-open");
      resolve();
    };
    opening = { gift, open };
    gift.el.classList.add("is-ready-to-open");
    gift.el.querySelector(".g-tag__status").textContent = "Tik om open te maken";
    fitTag(gift);
    companion.say({ text: "Daar is je cadeau! Tik erop om het open te maken.", mood: "happy" });
    nudge = setTimeout(() => {
      if (opening?.gift === gift) companion.say({ text: "Tik maar op je cadeau!", mood: "happy" });
    }, 15000);
  });
}

async function playUnwrap(id) {
  const gift = gifts.get(id);
  if (!gift) return;

  scrollToSceneX(gift.spot.out.x, true);
  // Give the watch page a moment to connect, so the family sees it open
  await liveReady();
  await wait(reducedMotion ? 0 : 900); // the wrapping paper tears open first

  // she opens it herself, with a tap (and only after a tap on this page may a
  // phone play its sound: the pop, the confetti and the ta-da)
  await tapToOpen(gift);

  liveEvent("unwrap", { id, title: gift.present.title, wish: gift.present.wish ?? "" });
  setState(gift, "unwrapped");
  updateProgress();
  grows.refresh({ animate: true });

  sfxAt(gift.el, "surprise"); // the paper, a party popper, confetti glittering down, ta-da (js/audio.js)
  if (!reducedMotion) {
    gift.el.classList.add("is-unwrapping");
    buzz([20, 30, 20]);
    setTimeout(() => burstFrom(gift.box), 520);
    // inside: not the present, just a question mark...
    setTimeout(() => sfx("wonder"), 1150);
    await wait(1900);
    gift.el.classList.remove("is-unwrapping");
  }

  // the hint grows out of it, then goes onto her wish list
  await hints.show(gift, { fresh: true });
  afterHint();
}

// After a new hint: her first real present once it's time for it, the big question once
// every game is played, otherwise how many are left
async function afterHint() {
  if (revealedYear()) return;
  if (firstGift()?.state === "due") {
    const said = companion.say([
      { text: "Wacht eens... hoor jij dat ook?", mood: "happy" },
      "Er ritselt iets... volgens mij is er iets voor jou!",
    ], { interrupt: true });
    await Promise.race([said, wait(reducedMotion ? 2500 : 4200)]);
    startFirstGift();
    return;
  }
  if (allPlayed()) {
    const said = companion.say({ text: "Dat was het laatste spelletje! Maar wat krijg je nou écht...?", mood: "happy" }, { interrupt: true });
    await Promise.race([said, wait(reducedMotion ? 2000 : 3400)]);
    startQuestion();
    return;
  }
  sayHowManyLeft();
}

function sayHowManyLeft() {
  const left = config.presents.filter((p) => !isUnwrapped(p.id)).length;
  const played = config.presents.length - left;
  // (with presents still to come after the break, no count: she'd look for ones that aren't there)
  const coming = [...gifts.values()].some((g) => g.state === "away");
  const line = coming ? "Op naar het volgende cadeau!" : left === 1 ? "Nog één cadeau te gaan!" : `Nog ${left} cadeaus te gaan!`;
  // the room grows along (js/room-grows.js): point it out now and then
  const cosy = played === 1 ? "Zie je het vuur? Bij elk spelletje wordt het hier een beetje gezelliger."
    : played === 3 ? "En kijk eens naar buiten: het sneeuwt steeds harder!" : null;
  // only one of them can be played next (the others wait for her first present): that one
  const open = [...gifts.values()].filter((g) => g.state !== "unwrapped" && presentState(g.present.id) === "ready");
  if (left > 1 && open.length === 1) {
    pointAt(open[0]);
    companion.say([line, open[0].state === "found" ? `Probeer ${open[0].present.title} eens!` : `Kijk eens ${open[0].spot.label}...`, cosy]);
    return;
  }
  companion.say([line, cosy]);
}

// Her first real present takes the whole screen too (js/first-gift.js)
function startFirstGift() {
  camera.release();
  hints.hide();
  companion.hush();
  question.startFirstGift();
}

// After her first present (and the pause): every present can be played again, and the
// ones that weren't in the room yet turn up in their hiding places
function afterFirstGift() {
  const arriving = [];
  for (const gift of gifts.values()) {
    const was = gift.state;
    if (gift.state !== "unwrapped") setState(gift, stateOf(gift.present));
    if (was === "away" && gift.state !== "away") arriving.push(gift);
    if (gift.state === "found" && presentState(gift.present.id) === "ready") warmUp(gift.present.game, { delay: 2500 });
  }
  updateProgress();
  if (allPlayed()) {
    setTimeout(startQuestion, 900);
    return;
  }
  // the new ones pop up in their hiding places, one after the other, with a sparkle
  if (!reducedMotion) {
    arriving.forEach((gift, i) => {
      gift.el.classList.add("is-arriving");
      gift.el.style.setProperty("--arrive-delay", `${600 + i * 450}ms`);
      setTimeout(() => sfxAt(gift.el, "sparkle"), 600 + i * 450);
      setTimeout(() => gift.el.classList.remove("is-arriving"), 2600 + i * 450);
    });
  }
  const left = config.presents.filter((p) => !isUnwrapped(p.id)).length;
  const next = [...gifts.values()].find((g) => g.state === "found") ?? arriving[0] ?? [...gifts.values()].find((g) => g.state === "hidden");
  if (next) pointAt(next);
  const NUMBER = { 2: "twee", 3: "drie", 4: "vier", 5: "vijf" };
  const news = arriving.length === 1 ? "En kijk: er is nog een cadeau verstopt in de kamer! Zoek maar!"
    : arriving.length > 1 ? `En kijk: er zijn nog ${NUMBER[arriving.length] ?? arriving.length} cadeaus verstopt in de kamer! Zoek maar!`
    : left === 1 ? "Nog één cadeau te gaan. Zoek maar!" : `Nog ${left} cadeaus te gaan. Zoek maar!`;
  companion.say([{ text: "Daar ben je weer! Wat een cadeau, hè?", mood: "happy" }, news]);
}

// The big question takes the whole screen: everything else in the room steps back first
function startQuestion() {
  camera.release();
  hints.hide();
  companion.hush();
  question.start();
}

// The end: the celebration once the big present is open, then the secret behind the frame,
// and last of all Mistletoe's book about the evening (right away if there's no secret)
async function celebrate() {
  if (!listReady) wishlist.render(); // her wish list: the real ones circled "Echt!" (by what they really are), her guesses marked
  // (the reveal: the star shines, mistletoe above the mantel. Once the confetti has come down:
  // everything at once is a lot for the phone, and nobody would see it)
  const revealed = loadProgress();
  setTimeout(() => grows.refresh({ animate: true, progress: revealed }), finale.hasHappened() || reducedMotion ? 0 : 3600);
  await finale.maybeCelebrate();
  grows.refresh({ animate: true }); // (the celebration: the fire at its warmest, the cat's hat)
  if (memories.hasSecret() && !secretSeen()) whenLookingAround(() => memories.nudgeSecret(), 1200);
  else if (!memories.hasSecret()) whenLookingAround(() => storybook.give(), 1400);
}

/**
 * The ending moves the room from one surprise to the next by itself. Never while
 * she's looking closely at something (a photo, her wish list, the letter): then
 * it waits until she has zoomed back out, and carries on a moment later.
 */
async function whenLookingAround(fn, delay = 0) {
  await camera.whenFree();
  await wait(reducedMotion ? 0 : delay);
  while (camera.isFocused() || document.querySelector("dialog[open]")) {
    await camera.whenFree();
    await wait(400);
  }
  fn();
}

// ==========================================================================
//  Go
// ==========================================================================

config.presents.forEach((present, index) => {
  const gift = createGift(present, index);
  if (gift) setState(gift, stateOf(present));
});
document.fonts?.ready.then(() => gifts.forEach((gift) => gift.state && gift.state !== "hidden" && gift.state !== "away" && fitTag(gift)));

updateProgress();
fillPhotos(scene);
const companion = setupCompanion({ cat: document.getElementById("cat") });
// the room grows with her evening: ornaments, the fire, the snow... (before roomLife: the
// ornaments it adds ring a note too)
setupLights(scene);
const grows = setupRoomGrows({ scene });
const roomLife = setupRoomLife({ scene, bubbleAt });
const village = setupVillage({ companion });
const runaways = setupRunaways({ scene, bubbleAt, scrollToSceneX, village, companion });
const finale = setupFinale({ scene, scrollToSceneX, roomLife, runawayTotal: runaways.total, companion });
const memories = setupMemories({ bubbleAt, scrollToSceneX, companion, onLetterClosed: () => whenLookingAround(() => storybook.give(), 900) });
const storybook = setupStorybook({ companion, scrollToSceneX, hasSecret: () => memories.hasSecret() });
let listReady = false; // her wish list shows the real ones already
const question = setupQuestion({
  onDone: celebrate,
  // while she looks at everything she got: get ready what the celebration needs
  onRevealed: () => {
    finale.prepare();
    wishlist.render();
    listReady = true;
    warmUp("boek/", { delay: 3000 }); // her book, for after the letter
  },
  onFirstGiftOpened: () => wishlist.render(),
  onFirstGiftDone: afterFirstGift,
});
// while that dialog fills the screen, the room behind it stands still (css/room.css)
const questionDialog = document.getElementById("question");
new MutationObserver(() => document.body.classList.toggle("is-still", questionDialog.open))
  .observe(questionDialog, { attributes: true, attributeFilter: ["open"] });
const wishlist = setupWishlist({
  companion,
  onBigQuestion: () => startQuestion(),
  onRevealAgain: () => question.showAgain(),
});
wishlist.render({ skip: justUnwrapped }); // its line gets written when the hint card flies in
const hints = setupHints({ room, wishlist, companion, scrollToSceneX, onReplay: (gift) => play(gift) });

// the list button: go and read the wish list on the wall (or come back from it)
document.getElementById("progress").addEventListener("click", () => {
  if (camera.focusedOn(wishlist.paper)) camera.release();
  else wishlist.open();
});
camera.onChange((focused) => {
  if (focused) {
    hideBubble();
    hideSwipeHint(false);
  }
  companion.reposition();
});
wireHugButtons(document);
restoreScroll();
padTapTargets();
addEventListener("resize", () => {
  clearTimeout(padTimer);
  padTimer = setTimeout(padTapTargets, 250);
});
startLive({ page: "de woonkamer", kind: "hub" });
// back from a close look at something: the family's watch page says she's looking around again
camera.onChange((focused) => {
  if (!focused) liveEvent("look", { at: "room" });
});

function settleIn() {
  resetIdle();
  if (!introSeen() && !anyFoundNow()) {
    setTimeout(welcome, reducedMotion ? 0 : 500);
    return;
  }
  showSwipeHint();
  // her first present (or the pause after it) still going on: carry on with it
  const gift = firstGift();
  if (gift?.state === "due" || gift?.state === "paused") {
    setTimeout(startFirstGift, 900);
    return;
  }
  // every game played: carry on with the ending, wherever she was
  if (allPlayed()) {
    if (!revealedYear()) setTimeout(startQuestion, 900);
    else if (!finale.hasHappened()) whenLookingAround(() => celebrate(), 900);
    else if (memories.hasSecret() && !secretSeen()) whenLookingAround(() => memories.nudgeSecret(), 900);
    else if (storybook.ready() && !storybook.isGiven()) whenLookingAround(() => storybook.give(), 900);
    else whenLookingAround(() => storybook.nudge(), 1400);
  }
}

// Halfway through the evening (something found, and Mistletoe's book not given yet) she may open
// the link again, from the chat with the family: then she's straight back where she was, instead
// of flying in all over again
const halfway = () => anyFoundNow() && !storybook.isGiven();
// she only starts once the family is watching (js/gate.js; ?start skips it)
const gated = gateNeeded();
if (justUnwrapped) {
  resetIdle();
  playUnwrap(justUnwrapped);
} else if (doorNeeded({ force: forceDoor, returning: halfway() })) {
  // a new visit: fly in from where she is, then knock on the front door. The
  // living room waits unseen behind both, with nothing to draw until she
  // walks in (js/door.js uncovers it)
  document.body.classList.add("is-outdoors");
  if (flightWanted() && !params.has("noflight")) showFlight(() => showDoor(settleIn));
  else showDoor(settleIn);
} else if (!gated) {
  settleIn();
}
if (gated) {
  const open = showGate();
  // straight back in the room: carry on once the gate opens (the pause and the big moments
  // are dialogs, and those would come out on top of it)
  if (!justUnwrapped && !document.body.classList.contains("is-outdoors")) open.then(settleIn);
}

// presents she has found but not played yet: get their games ready in the background
for (const gift of gifts.values()) {
  if (gift.state === "found" && presentState(gift.present.id) === "ready") warmUp(gift.present.game, { delay: 5000 });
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
      label: "Eerste cadeau",
      onClick: () => {
        // two games played (the second one real), and her first present about to come
        devToFirstGift();
        location.reload();
      },
    },
    {
      label: "Finale",
      onClick: () => {
        // every game played (her first present too), and the ending from the start: the big question
        config.presents.forEach((p) => markUnwrapped(p.id));
        devPastFirstGift();
        resetEnding();
        location.reload();
      },
    },
    { label: "Kerstboek", onClick: () => { location.href = new URL("boek/", HUB_URL).href; } },
    { label: "Voorbeeldboek", onClick: () => { location.href = new URL("boek/?demo", HUB_URL).href; } },
    { label: "Dev-modus uit", onClick: () => { location.search = "?dev=off"; } },
  ]);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
